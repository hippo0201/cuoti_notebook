import crypto from "node:crypto";

const BAIDU_HOST = "aip.baidubce.com";
const TOKEN_ENDPOINT = `https://${BAIDU_HOST}/oauth/2.0/token`;
const ENDPOINT_V2 = "/rest/2.0/ocr/v1/remove_handwriting_v2";
const ENDPOINT_V1 = "/rest/2.0/ocr/v1/remove_handwriting";

const MAX_BASE64_LEN = 4 * 1024 * 1024;

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

const tokenCache = new Map<string, CachedToken>();

export class BaiduOcrError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function resetBaiduTokenCacheForTest(): void {
  tokenCache.clear();
}

function bceUriEncode(str: string, encodeSlash = true): string {
  const encoded = encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return encodeSlash ? encoded : encoded.replace(/%2F/g, "/");
}

function hmacSha256Hex(key: string, data: string): string {
  return crypto.createHmac("sha256", key).update(data).digest("hex");
}

export function isBceIamAk(apiKey: string): boolean {
  return apiKey.startsWith("ALTAK");
}

export function buildBceAuthHeader(
  method: string,
  endpointPath: string,
  host: string,
  bceDate: string,
  apiKey: string,
  secretKey: string
): string {
  const expiration = 1800;
  const authStringPrefix = `bce-auth-v1/${apiKey}/${bceDate}/${expiration}`;
  const signingKey = hmacSha256Hex(secretKey, authStringPrefix);

  const canonicalUri = bceUriEncode(endpointPath, false);
  const canonicalHeaders = [
    `host:${bceUriEncode(host)}`,
    `x-bce-date:${bceUriEncode(bceDate)}`,
  ].join("\n");
  const signedHeaders = "host;x-bce-date";

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    "",
    canonicalHeaders,
  ].join("\n");

  const signature = hmacSha256Hex(signingKey, canonicalRequest);
  return `${authStringPrefix}/${signedHeaders}/${signature}`;
}

export interface BaiduTokenOptions {
  apiKey?: string;
  secretKey?: string;
  fetchImpl?: typeof fetch;
}

function resolveBaiduCredentials(options: BaiduTokenOptions = {}): {
  apiKey: string;
  secretKey: string;
} {
  const apiKey = (
    options.apiKey ??
    process.env.BAIDU_OCR_API_KEY ??
    process.env.BAIDU_API_KEY ??
    ""
  ).trim();
  const secretKey = (
    options.secretKey ??
    process.env.BAIDU_OCR_SECRET_KEY ??
    process.env.BAIDU_SECRET_KEY ??
    ""
  ).trim();

  if (!apiKey || !secretKey) {
    throw new BaiduOcrError(
      400,
      "尚未配置百度智能云 OCR 凭据，请在 .env.local 中设置 BAIDU_OCR_API_KEY 和 BAIDU_OCR_SECRET_KEY 并重启服务"
    );
  }
  return { apiKey, secretKey };
}

export async function getBaiduAccessToken(
  options: BaiduTokenOptions = {}
): Promise<string> {
  const { apiKey, secretKey } = resolveBaiduCredentials(options);
  const fetchImpl = options.fetchImpl ?? fetch;

  const cached = tokenCache.get(apiKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.accessToken;
  }

  const params = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: apiKey,
    client_secret: secretKey,
  });

  const res = await fetchImpl(`${TOKEN_ENDPOINT}?${params.toString()}`, {
    method: "POST",
    signal: AbortSignal.timeout(15_000),
  });

  const data = (await res.json().catch(() => null)) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  } | null;

  if (!res.ok || !data?.access_token) {
    throw new BaiduOcrError(
      502,
      `获取百度智能云 Access Token 失败：${data?.error_description || data?.error || `HTTP ${res.status}`}`
    );
  }

  const ttlSeconds = Math.max(60, (data.expires_in ?? 2592000) - 300);
  tokenCache.set(apiKey, {
    accessToken: data.access_token,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });

  return data.access_token;
}

export interface RemoveHandwritingOptions extends BaiduTokenOptions {
  enableDetect?: boolean;
  version?: "v1" | "v2";
}

export interface RemoveHandwritingResult {
  imageDataUrl: string;
  logId?: number | string;
}

function stripDataUrlPrefix(input: string): string {
  const trimmed = input.trim();
  const commaIdx = trimmed.indexOf(",");
  if (trimmed.startsWith("data:") && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).trim();
  }
  return trimmed;
}

async function callRemoveEndpoint(
  endpointPath: string,
  base64Body: string,
  enableDetect: boolean,
  apiKey: string,
  secretKey: string,
  fetchImpl: typeof fetch
): Promise<RemoveHandwritingResult> {
  const formBody = new URLSearchParams();
  formBody.set("image", base64Body);
  formBody.set("enable_detect", enableDetect ? "true" : "false");

  let url = `https://${BAIDU_HOST}${endpointPath}`;
  const headers: Record<string, string> = {
    "content-type": "application/x-www-form-urlencoded",
  };

  if (isBceIamAk(apiKey)) {
    const bceDate = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    headers["host"] = BAIDU_HOST;
    headers["x-bce-date"] = bceDate;
    headers["authorization"] = buildBceAuthHeader(
      "POST",
      endpointPath,
      BAIDU_HOST,
      bceDate,
      apiKey,
      secretKey
    );
  } else {
    const accessToken = await getBaiduAccessToken({
      apiKey,
      secretKey,
      fetchImpl,
    });
    url += `?access_token=${encodeURIComponent(accessToken)}`;
  }

  const res = await fetchImpl(url, {
    method: "POST",
    headers,
    body: formBody.toString(),
    signal: AbortSignal.timeout(30_000),
  });

  const data = (await res.json().catch(() => null)) as {
    log_id?: number | string;
    image_processed?: string;
    result?: { image_processed?: string };
    error_code?: number;
    error_msg?: string;
  } | null;

  if (!res.ok || !data) {
    throw new BaiduOcrError(
      502,
      `调用百度去手写服务失败（HTTP ${res.status}）`
    );
  }

  if (data.error_code) {
    throw new BaiduOcrError(
      400,
      `百度去手写服务返回错误（${data.error_code}）：${data.error_msg || "请检查接口权限或余额"}`
    );
  }

  const processedBase64 =
    typeof data.image_processed === "string" && data.image_processed
      ? data.image_processed
      : typeof data.result?.image_processed === "string" &&
          data.result.image_processed
        ? data.result.image_processed
        : "";

  if (!processedBase64) {
    throw new BaiduOcrError(502, "百度去手写服务未返回处理后的图片数据");
  }

  return {
    imageDataUrl: `data:image/jpeg;base64,${processedBase64}`,
    logId: data.log_id,
  };
}

export async function removeHandwritingWithBaidu(
  imageBase64OrDataUrl: string,
  options: RemoveHandwritingOptions = {}
): Promise<RemoveHandwritingResult> {
  const base64Body = stripDataUrlPrefix(imageBase64OrDataUrl);
  if (!base64Body) {
    throw new BaiduOcrError(400, "请先上传有效的图片数据");
  }
  if (base64Body.length > MAX_BASE64_LEN) {
    throw new BaiduOcrError(
      400,
      "图片编码体积超过百度去手写接口 4MB 上限，请先压缩或裁小后再试"
    );
  }

  const { apiKey, secretKey } = resolveBaiduCredentials(options);
  const fetchImpl = options.fetchImpl ?? fetch;
  const enableDetect = options.enableDetect ?? false;

  const forcedVersion =
    options.version ??
    (process.env.BAIDU_OCR_HANDWRITING_VERSION as "v1" | "v2" | undefined);
  const endpoints =
    forcedVersion === "v1"
      ? [ENDPOINT_V1]
      : forcedVersion === "v2"
        ? [ENDPOINT_V2]
        : [ENDPOINT_V2, ENDPOINT_V1];

  let lastError: unknown;
  for (const ep of endpoints) {
    try {
      return await callRemoveEndpoint(
        ep,
        base64Body,
        enableDetect,
        apiKey,
        secretKey,
        fetchImpl
      );
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof BaiduOcrError
    ? lastError
    : new BaiduOcrError(502, "百度去手写服务调用失败");
}
