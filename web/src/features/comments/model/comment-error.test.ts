import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { commentErrorKey, reactErrorKey } from "./comment-error";

describe("reactErrorKey", () => {
  it("maps the reaction rejections to their own messages", () => {
    expect(reactErrorKey(new ApiError(403, "banned"))).toBe("reactErrors.banned");
    expect(reactErrorKey(new ApiError(403, "own_comment"))).toBe("reactErrors.own_comment");
    expect(reactErrorKey(new ApiError(404, "not_found"))).toBe("reactErrors.not_found");
  });

  it("a lost session asks to sign in; anything else is generic", () => {
    expect(reactErrorKey(new ApiError(401, null))).toBe("signInToReact");
    expect(reactErrorKey(new ApiError(500, "internal"))).toBe("reactErrors.generic");
    expect(reactErrorKey(new Error("offline"))).toBe("reactErrors.generic");
  });
});

describe("commentErrorKey", () => {
  it("keeps its own mapping", () => {
    expect(commentErrorKey(new ApiError(403, "banned"))).toBe("errors.banned");
    expect(commentErrorKey(new ApiError(401, null))).toBe("signInToComment");
    expect(commentErrorKey(new Error("x"))).toBe("errors.generic");
  });
});
