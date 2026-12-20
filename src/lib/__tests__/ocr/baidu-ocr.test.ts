import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BaiduOcrError,
  removeHandwritingWithBaidu,
  resetBaiduTokenCacheForTest,
} from "@/lib/ocr/baidu-ocr";

describe("src/lib/baidu-ocr.ts", () => {
  beforeEach(() => {
    resetBaiduTokenCacheForTest();
  });

  afterEach(() => {
    resetBaiduTokenCacheForTest();
  });

  it("throws clear 400 error when Baidu OCR credentials are missing", async () => {
    await expect(
      removeHandwritingWithBaidu("data:image/jpeg;base64,abc", {
        apiKey: "",
        secretKey: "",
      })
    ).rejects.toMatchObject({
      status: 400,
    });
  });

  it("caches OAuth token and falls back from v2 to v1 when v2 fails", async () => {
    let tokenCalls = 0;
    const calledPaths: string[] = [];

    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/oauth/2.0/token")) {
        tokenCalls++;
        return new Response(
          JSON.stringify({
            access_token: "mock-token-123",
            expires_in: 2592000,
          }),
          { status: 200 }
        );
      }
      calledPaths.push(url);
      if (url.includes("remove_handwriting_v2")) {
        return new Response(
          JSON.stringify({ error_code: 18, error_msg: "v2 unsupported" }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          log_id: 123456,
          image_processed: "CLEANED_BASE64_BYTES",
        }),
        { status: 200 }
      );
    };

    const first = await removeHandwritingWithBaidu(
      "data:image/jpeg;base64,RAW_IMG",
      {
        apiKey: "ak_oauth_test",
        secretKey: "sk_oauth_test",
        fetchImpl: mockFetch,
      }
    );
    expect(first.imageDataUrl).toBe("data:image/jpeg;base64,CLEANED_BASE64_BYTES");
    expect(first.logId).toBe(123456);
    expect(calledPaths.some((p) => p.includes("remove_handwriting_v2"))).toBe(true);
    expect(calledPaths.some((p) => p.includes("remove_handwriting?"))).toBe(true);

    // Second call should reuse cached token
    await removeHandwritingWithBaidu("data:image/jpeg;base64,RAW_IMG_2", {
      apiKey: "ak_oauth_test",
      secretKey: "sk_oauth_test",
      version: "v1",
      fetchImpl: mockFetch,
    });
    expect(tokenCalls).toBe(1);
  });

  it("uses BCE IAM v1 signature headers for ALTAK* keys without OAuth token calls", async () => {
    let tokenCalls = 0;
    let sawBceAuth = false;
    let sawBceDate = false;

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes("/oauth/2.0/token")) {
        tokenCalls++;
        return new Response("{}", { status: 500 });
      }
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (headers.authorization?.startsWith("bce-auth-v1/ALTAKTEST123/")) {
        sawBceAuth = true;
      }
      if (headers["x-bce-date"]) {
        sawBceDate = true;
      }
      return new Response(
        JSON.stringify({
          log_id: 999,
          result: { image_processed: "IAM_CLEANED_DATA" },
        }),
        { status: 200 }
      );
    };

    const res = await removeHandwritingWithBaidu(
      "data:image/jpeg;base64,RAW_IMG",
      {
        apiKey: "ALTAKTEST123",
        secretKey: "secret_iam_key",
        fetchImpl: mockFetch,
      }
    );
    expect(tokenCalls).toBe(0);
    expect(sawBceAuth).toBe(true);
    expect(sawBceDate).toBe(true);
    expect(res.imageDataUrl).toBe("data:image/jpeg;base64,IAM_CLEANED_DATA");
  });

  it("surfaces Baidu API error_code and error_msg clearly", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          error_code: 17,
          error_msg: "Open api daily request limit reached",
        }),
        { status: 200 }
      );

    await expect(
      removeHandwritingWithBaidu("data:image/jpeg;base64,RAW_IMG", {
        apiKey: "ALTAK_ERR",
        secretKey: "sk_err",
        version: "v1",
        fetchImpl: mockFetch,
      })
    ).rejects.toThrowError(BaiduOcrError);
  });
});
