import { describe, expect, it } from "vitest";
import {
  OpenAiVisionOcrProvider,
  parseOcrResponseContent,
} from "@/lib/ocr";

describe("src/lib/ocr.ts", () => {
  it("parses and clamps normalized bounding boxes from JSON response", () => {
    const content = `\`\`\`json
    {
      "boxes": [
        { "x": -0.1, "y": 0.1, "width": 0.5, "height": 0.25, "text": "第1题：求导数", "confidence": 0.96 },
        { "x": 0.2, "y": 0.5, "width": 1.2, "height": 0.8, "text": "第2题：几何证明" },
        { "x": 0.1, "y": 0.1, "width": 0.005, "height": 0.005, "text": "过小噪点应被过滤" }
      ]
    }
    \`\`\``;

    const boxes = parseOcrResponseContent(content);
    expect(boxes).toHaveLength(2);
    expect(boxes[0]).toMatchObject({
      x: 0,
      y: 0.1,
      width: 0.5,
      height: 0.25,
      text: "第1题：求导数",
      confidence: 0.96,
    });
    expect(boxes[1].x).toBe(0.2);
    expect(boxes[1].width).toBeCloseTo(0.8);
    expect(boxes[1].height).toBeCloseTo(0.5);
  });

  it("falls back gracefully when OCR env vars are not configured", async () => {
    const provider = new OpenAiVisionOcrProvider({ baseUrl: "", apiKey: "" });
    const res = await provider.segment("data:image/jpeg;base64,abc");
    expect(res.mode).toBe("fallback-manual");
    expect(res.boxes).toEqual([]);
    expect(res.message).toContain("手动框选");
  });

  it("parses mocked upstream Vision API response and falls back on upstream failure", async () => {
    const okProvider = new OpenAiVisionOcrProvider({
      baseUrl: "https://mock-ocr.local/v1",
      apiKey: "test-key",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    boxes: [
                      { x: 0.05, y: 0.1, width: 0.85, height: 0.2, text: "题目A" },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200 }
        ),
    });

    const okResult = await okProvider.segment("data:image/jpeg;base64,abc");
    expect(okResult.mode).toBe("ocr");
    expect(okResult.boxes).toHaveLength(1);
    expect(okResult.boxes[0].text).toBe("题目A");

    const failProvider = new OpenAiVisionOcrProvider({
      baseUrl: "https://mock-ocr.local/v1",
      apiKey: "test-key",
      fetchImpl: async () => new Response("server error", { status: 502 }),
    });
    const failResult = await failProvider.segment("data:image/jpeg;base64,abc");
    expect(failResult.mode).toBe("fallback-manual");
    expect(failResult.boxes).toEqual([]);
  });
});
