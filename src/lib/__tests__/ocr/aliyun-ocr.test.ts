import { describe, expect, it, vi } from "vitest";
import {
  mapSubjectToAliyunCode,
  parseAliyunPaperCutData,
  segmentPaperWithAliyun,
  type AliyunOcrClientLike,
} from "@/lib/ocr/aliyun-ocr";

describe("aliyun-ocr", () => {
  it("maps Chinese subject names to Aliyun OCR subject codes", () => {
    expect(mapSubjectToAliyunCode("数学")).toBe("Math");
    expect(mapSubjectToAliyunCode("高中数学")).toBe("Math");
    expect(mapSubjectToAliyunCode("语文")).toBe("Chinese");
    expect(mapSubjectToAliyunCode("英语")).toBe("English");
    expect(mapSubjectToAliyunCode("物理")).toBe("Physics");
    expect(mapSubjectToAliyunCode("化学")).toBe("Chemistry");
    expect(mapSubjectToAliyunCode("生物")).toBe("Biology");
    expect(mapSubjectToAliyunCode("历史")).toBe("History");
    expect(mapSubjectToAliyunCode("地理")).toBe("Geography");
    expect(mapSubjectToAliyunCode("政治")).toBe("Politics");
    expect(mapSubjectToAliyunCode("错题本")).toBe("default");
  });

  it("parses page_list/subject_list coordinates and text from RecognizeEduPaperCut data", () => {
    const rawData = JSON.stringify({
      page_list: [
        {
          orgWidth: 1000,
          orgHeight: 2000,
          subject_list: [
            {
              content_list_info: [
                {
                  text: "1. 已知集合 A = {1, 2}",
                  pos: [
                    { x: 100, y: 200 },
                    { x: 900, y: 200 },
                    { x: 900, y: 500 },
                    { x: 100, y: 500 },
                  ],
                },
                {
                  content: "A. 1  B. 2",
                  pos: [
                    { x: 100, y: 520 },
                    { x: 800, y: 520 },
                    { x: 800, y: 600 },
                    { x: 100, y: 600 },
                  ],
                },
              ],
            },
            {
              text: "2. 解方程 x^2 = 4",
              pos: [
                { x: 100, y: 800 },
                { x: 900, y: 800 },
                { x: 900, y: 1200 },
                { x: 100, y: 1200 },
              ],
            },
          ],
        },
      ],
    });

    const boxes = parseAliyunPaperCutData(rawData);
    expect(boxes).toHaveLength(2);
    expect(boxes[0].x).toBeCloseTo(0.095, 3);
    expect(boxes[0].y).toBeCloseTo(0.095, 3);
    expect(boxes[0].width).toBeCloseTo(0.81, 3);
    expect(boxes[0].height).toBeCloseTo(0.21, 3);
    expect(boxes[0].text).toContain("已知集合");
    expect(boxes[0].text).toContain("A. 1");

    expect(boxes[1].y).toBeCloseTo(0.395, 3);
    expect(boxes[1].height).toBeCloseTo(0.21, 3);
    expect(boxes[1].text).toBe("2. 解方程 x^2 = 4");
  });

  it("falls back cleanly when Aliyun credentials are missing", async () => {
    const prevId = process.env.ALIYUN_ACCESS_KEY_ID;
    const prevSecret = process.env.ALIYUN_ACCESS_KEY_SECRET;
    delete process.env.ALIYUN_ACCESS_KEY_ID;
    delete process.env.ALIYUN_ACCESS_KEY_SECRET;

    try {
      const result = await segmentPaperWithAliyun(
        "data:image/jpeg;base64,/9j/4AAQSkZJRg=="
      );
      expect(result.mode).toBe("fallback-local");
      expect(result.boxes).toEqual([]);
      expect(result.message).toContain("尚未配置阿里云");
    } finally {
      if (prevId !== undefined) process.env.ALIYUN_ACCESS_KEY_ID = prevId;
      if (prevSecret !== undefined) {
        process.env.ALIYUN_ACCESS_KEY_SECRET = prevSecret;
      }
    }
  });

  it("calls Aliyun client override and maps returned question boxes", async () => {
    const mockClient: AliyunOcrClientLike = {
      recognizeEduPaperCutWithOptions: vi.fn(async () => ({
        body: {
          code: "200",
          data: JSON.stringify({
            page_list: [
              {
                orgWidth: 1000,
                orgHeight: 1000,
                subject_list: [
                  {
                    text: "计算 1 + 1 = ?",
                    pos: [
                      { x: 50, y: 100 },
                      { x: 950, y: 100 },
                      { x: 950, y: 300 },
                      { x: 50, y: 300 },
                    ],
                  },
                ],
              },
            ],
          }),
        },
      })),
    };

    const result = await segmentPaperWithAliyun(
      "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
      {
        subjectName: "数学",
        clientOverride: mockClient,
      }
    );

    expect(result.mode).toBe("aliyun");
    expect(result.boxes).toHaveLength(1);
    expect(result.boxes[0].text).toBe("计算 1 + 1 = ?");
    expect(mockClient.recognizeEduPaperCutWithOptions).toHaveBeenCalledTimes(1);
  });
});
