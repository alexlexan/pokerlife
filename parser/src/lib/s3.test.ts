import { ReadStream } from "fs";
import { DeleteObjectCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { deleteObject, extToContentType, objectSize, uploadFile } from "./s3";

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
    vi.spyOn(S3Client.prototype, "send").mockImplementation(send);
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
  it.each([failure("Forbidden", 403), failure("InternalError", 500), failure("TimeoutError")])(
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
  it("deleteObject: deletes exactly this key", async () => {
    send.mockResolvedValue({});
    await deleteObject("assets/learn/a.mp4");
    const command = send.mock.calls[0][0];
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toEqual({ Bucket: "bucket", Key: "assets/learn/a.mp4" });
  });
});
