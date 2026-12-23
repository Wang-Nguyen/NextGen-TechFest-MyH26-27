export const clusters = { A: "AI Quest", B: "Robotics và Drone ảo", C: "Game và đồ họa số" };
export const tasks = [
  [
    "digital",
    "A",
    "Bài test năng lực số",
    "Giải 20 tình huống trong 12 phút về AI, kiểm chứng thông tin, an toàn dữ liệu và sáng tạo nội dung số.",
  ],
  [
    "prompt",
    "A",
    "Prompt Lab",
    "Viết hai phiên bản câu lệnh cho một trợ lý AI. Chụp kết quả và giải thích thay đổi giúp câu trả lời chính xác hơn.",
  ],
  [
    "verify",
    "A",
    "Kiểm chứng thông tin",
    "Đối chiếu một thông tin với hai nguồn độc lập. Chụp nguồn, ngày công bố và kết luận của bạn.",
  ],
  [
    "privacy",
    "A",
    "An toàn dữ liệu",
    "Dùng dữ liệu giả để minh họa cách phát hiện và che thông tin cá nhân trước khi chia sẻ.",
  ],
  [
    "local",
    "A",
    "Bài toán địa phương",
    "Chọn một vấn đề tại địa phương và trình bày sơ đồ giải pháp ứng dụng AI cùng cách kiểm tra hiệu quả.",
  ],
  [
    "delivery",
    "B",
    "Robot giao hàng",
    "Lập lộ trình đưa hàng qua các trạm. Ghi lại kết quả, thời gian và ảnh robot tại đích.",
  ],
  [
    "sorting",
    "B",
    "Robot phân loại",
    "Phân loại vật theo quy tắc tại gian. Chụp kết quả và ghi số vật đúng trên tổng số vật.",
  ],
  [
    "race",
    "B",
    "Virtual Drone Race",
    "Điều khiển drone trên phần mềm mô phỏng qua các cổng theo thứ tự. Chụp bảng thành tích cuối lượt.",
  ],
  [
    "rescue",
    "B",
    "Virtual Drone Rescue",
    "Tìm các mục tiêu cứu hộ trên bản đồ mô phỏng. Chụp báo cáo nhiệm vụ và mô tả lộ trình.",
  ],
  [
    "poster",
    "C",
    "Canva Poster",
    "Thiết kế poster cho ngày hội công nghệ với tiêu đề, thông điệp và hình ảnh có quyền sử dụng.",
  ],
  ["story", "C", "AI Story", "Kể một câu chuyện bằng ba khung hình, mô tả phần tự thực hiện và phần có AI hỗ trợ."],
  [
    "video",
    "C",
    "Video ngắn",
    "Tạo video giới thiệu một trải nghiệm tại ngày hội. Gửi ảnh khung hình tiêu biểu và đường dẫn nếu có.",
  ],
  [
    "painting",
    "C",
    "Digital Painting",
    "Vẽ một không gian học tập tương lai. Gửi ảnh quá trình và tác phẩm hoàn chỉnh.",
  ],
  ["maker", "C", "Game Maker", "Xây dựng một màn chơi có mục tiêu và điều kiện thắng. Ghi lại thao tác chơi thử."],
  ["logic", "C", "Logic Game", "Giải thử thách logic tại gian. Gửi ảnh kết quả và mô tả các bước suy luận."],
  [
    "ux",
    "C",
    "UI/UX",
    "Thiết kế luồng đăng ký ngày hội trên điện thoại. Chụp các màn hình chính và giải thích lựa chọn.",
  ],
] as const;
export const stages: Record<string, string> = {
  new: "Chưa thực hiện",
  active: "Đang thực hiện",
  draft: "Bản nháp",
  sent: "Đã nộp bài",
  grading: "Đang chấm điểm",
  revise: "Yêu cầu bổ sung",
  graded: "Đã chấm điểm",
  released: "Đã công bố kết quả",
};
export type Config = {
  listed?: boolean;
  removed?: boolean;
  title?: string;
  open: boolean;
  deadline: string;
  start: string;
  end: string;
  venue: string;
  instruction: string;
  capacity: number;
  mode: "solo" | "team" | "both";
  links: boolean;
  count: number;
  mb: number;
  criteria: [string, number][];
  rule: "average" | "max" | "min";
};
export function defaults(group: string, instruction: string): Config {
  return {
    open: true,
    deadline: "",
    start: "",
    end: "",
    venue: "",
    instruction,
    capacity: 0,
    mode: "solo",
    links: group === "C",
    count: 10,
    mb: 10,
    criteria:
      group === "B"
        ? [
            ["Hoàn thành nhiệm vụ", 50],
            ["Độ chính xác", 30],
            ["Thời gian", 20],
          ]
        : [
            ["Hoàn thành nhiệm vụ", 50],
            [group === "A" ? "Kiểm chứng và giải thích" : "Tính sáng tạo", 30],
            ["Chất lượng sản phẩm", 20],
          ],
    rule: "average",
  };
}
export type Task = {
  id: string;
  title: string;
  group: keyof typeof clusters;
  config: Config;
  site: string;
  quiz: string;
  revision: number;
};
export type Work = {
  id: string;
  activity: string;
  team: string;
  owner: string;
  registered: number;
  state: string;
  revision: number;
  version: number;
  released: number | null;
};
export type Entry = { version: number; note: string; link: string; photos: string[]; submitted: number | null };
export type Mark = {
  scores: number[];
  total: number;
  feedback: string;
  internal: string;
  seconds: number;
  accuracy: number;
  tries: number;
  outcome: string;
};
export type Review = { version: number; actor: string; action: string; recorded: number; detail: Mark };
export type Published = { score: number; maximum: number; feedback: string[]; outcome: string[] };
export type Notice = { error?: string; success?: string };
export function stamp(time: number | null) {
  return time
    ? new Date(time).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" })
    : "—";
}
export function localTime(value: string) {
  return value ? Date.parse(value + ":00+07:00") : 0;
}
export function registrationStatus(task: Task, used: number) {
  if (!task.config.open || (task.id === "digital" && !task.quiz)) return "Chưa mở";
  if (task.config.deadline && Date.now() > localTime(task.config.deadline)) return "Hết hạn đăng ký";
  if (task.config.end && Date.now() > localTime(task.config.end)) return "Đã kết thúc";
  if (task.config.capacity && used >= task.config.capacity) return "Hết suất";
  return "Đang mở";
}
