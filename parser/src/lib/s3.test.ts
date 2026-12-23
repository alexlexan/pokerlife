import { ReadStream } from "fs";
import { DeleteObjectCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { deleteObject, extToContentType, objectSize, uploadBuffer, uploadFile } from "./s3";

const upload = vi.hoisted(() => ({ options: [] as any[], done: vi.fn() }));
vi.mock("@aws-sdk/lib-storage", () => ({
  Upload: class {
    constructor(options: unknown) {
      upload.options.push(options);
    }
    done = upload.done;
  },
}));

describe("extToContentType", () => {
  it("maps modern image formats", () => {
    expect(extToContentType(".webp")).toBe("image/webp");
    expect(extToContentType(".avif")).toBe("image/avif");
  });
  it("keeps the existing mappings and the fallback", () => {
    expect(extToContentType(".jpg")).toBe("image/jpeg");
    expect(extToContentType(".mp4")).toBe("video/mp4");
    expect(extToContentType(".xyz")).toBe("application/octet-stream");
  });
});

describe("objects in the bucket", () => {
  // nothing leaves the machine: the client's send is replaced
  const send = vi.fn();
  beforeEach(() => {
    vi.stubEnv("S3_BUCKET", "bucket");
    vi.spyOn(S3Client.prototype, "send").mockImplementation(function (this: S3Client, ...args: unknown[]) {
      return send.apply(this, args);
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    send.mockReset();
    upload.done.mockReset();
    upload.options.length = 0;
  });
  const failure = (name: string, httpStatusCode?: number) =>
    Object.assign(new Error(name), { name, $metadata: httpStatusCode ? { httpStatusCode } : {} });

  it("objectSize: the size from HeadObject", async () => {
    send.mockResolvedValue({ ContentLength: 42 });
    expect(await objectSize("assets/learn/a.mp4")).toBe(42);
    const command = send.mock.calls[0][0];
    expect(command).toBeInstanceOf(HeadObjectCommand);
    expect(command.input).toEqual({ Bucket: "bucket", Key: "assets/learn/a.mp4" });
  });
  it("objectSize: null only for a 404", async () => {
    send.mockRejectedValue(failure("NotFound", 404));
    expect(await objectSize("k")).toBeNull();
  });
  it("objectSize: a 403 says what is probably wrong", async () => {
    const error = failure("Forbidden", 403);
    send.mockRejectedValue(error);
    await expect(objectSize("assets/learn/a.mp4")).rejects.toMatchObject({
      message: "S3 refused HEAD assets/learn/a.mp4 (403): the credentials may lack ListBucket",
      cause: error,
    });
  });
  it.each([failure("InternalError", 500), failure("TimeoutError")])(
    "objectSize: $name is an error, not an absent file",
    async (error) => {
      send.mockRejectedValue(error);
      await expect(objectSize("k")).rejects.toBe(error);
    },
  );
  it("uploadFile: streams the file in parts with its type and a year of cache", async () => {
    await uploadFile(__filename, "assets/learn/a.mp4", "video/mp4");
    const [{ client, params, partSize, queueSize }] = upload.options;
    expect(client).toBeInstanceOf(S3Client);
    expect({ partSize, queueSize }).toEqual({ partSize: 8 * 1024 * 1024, queueSize: 3 });
    const { Body, ...rest } = params;
    expect(rest).toEqual({
      Bucket: "bucket", Key: "assets/learn/a.mp4", ContentType: "video/mp4",
      CacheControl: "public, max-age=31536000, immutable",
    });
    expect(Body).toBeInstanceOf(ReadStream);
    expect(Body.path).toBe(__filename);
    Body.destroy();
    expect(upload.done).toHaveBeenCalledOnce();
  });
  it("uploadFile: a failed upload is an error", async () => {
    upload.done.mockRejectedValue(new Error("down"));
    await expect(uploadFile(__filename, "k", "video/mp4")).rejects.toThrow("down");
    upload.options[0].params.Body.destroy();
  });
  const settings = async (client: any) => ({
    maxAttempts: await client.config.maxAttempts(),
    forcePathStyle: client.config.forcePathStyle,
    region: await client.config.region(),
    expectContinueHeader: client.config.expectContinueHeader,
    handler: await client.config.requestHandler.configProvider,
  });
  it("uploadFile: its own client that waits longer, gives up on a stalled part and retries more", async () => {
    await uploadFile(__filename, "k", "video/mp4");
    const { client, params } = upload.options[0];
    params.Body.destroy();
    const own = await settings(client);
    expect(own).toMatchObject({ maxAttempts: 10, forcePathStyle: true });
    expect(own.handler).toMatchObject({ connectionTimeout: 5_000, requestTimeout: 300_000, throwOnRequestTimeout: true });
    expect(own.handler.socketTimeout).toBeUndefined();
    expect(own.expectContinueHeader).toBe(false);

    send.mockResolvedValue({ ContentLength: 1 });
    await objectSize("k");
    await deleteObject("k");
    await uploadBuffer(Buffer.from("x"), "k", "text/plain");
    const [shared, ...rest] = send.mock.contexts;
    expect(shared).not.toBe(client);
    for (const other of rest) expect(other).toBe(shared);
    const common = await settings(shared);
    expect(common).toMatchObject({ maxAttempts: 2, forcePathStyle: true, region: own.region });
    expect(common.handler).toMatchObject({ connectionTimeout: 5_000, requestTimeout: 60_000 });
    expect(common.handler.throwOnRequestTimeout).toBeUndefined();
    // the SDK's default: the header goes with bodies of 2 MiB and more
    expect(common.expectContinueHeader).toBe(2_097_152);
  });
  it("deleteObject: deletes exactly this key", async () => {
    send.mockResolvedValue({});
    await deleteObject("assets/learn/a.mp4");
    const command = send.mock.calls[0][0];
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toEqual({ Bucket: "bucket", Key: "assets/learn/a.mp4" });
  });
});
