export const prototypeImages = {
  hero: "Hình minh họa học sinh thao tác robot tại khu triển lãm công nghệ",
  robot: "Hình minh họa thử thách điều khiển robot trên sa bàn",
  event: "Hình minh họa sân khấu và các cụm trải nghiệm TechFest",
  ai: "Hình minh họa học sinh thực hành tại khu trải nghiệm AI",
  drone: "Hình minh họa màn hình thử thách điều khiển drone mô phỏng",
  maker: "Hình minh họa học sinh sáng tạo sản phẩm số",
  team: "Hình minh họa nhóm học sinh làm việc cùng nhau",
} as const;

export type PrototypeImageName = keyof typeof prototypeImages;

export const schoolSection = { href: "/cong-truong", label: "Trường học" } as const;

export const zones = [
  { letter: "A", title: "AI & Năng lực số", subtitle: "Thử thách tư duy", image: "ai", color: "blue", description: "Khám phá cách AI hoạt động, làm nhiệm vụ kiểm chứng thông tin và thực hành an toàn số." },
  { letter: "B", title: "Robotics & Drone mô phỏng", subtitle: "Điều khiển và thực hành", image: "robot", color: "violet", description: "Thử sức với robot và luyện đường bay trên phần mềm mô phỏng ngay tại ngày hội." },
  { letter: "C", title: "Game & Đồ họa số", subtitle: "Sáng tạo sản phẩm", image: "maker", color: "mint", description: "Thử thiết kế nhân vật, xây ý tưởng trò chơi và kể chuyện bằng hình ảnh số." },
] as const;

export const assessments = [
  { type: "so", title: "Năng lực số", icon: "monitor", description: "Tư duy AI, kiểm chứng thông tin, an toàn dữ liệu và sáng tạo nội dung số." },
  { type: "nghe", title: "Nghề nghiệp nền tảng", icon: "compass", description: "Nhìn lại sở thích và cách bạn học, làm việc, giải quyết vấn đề." },
] as const;

export const journey = [
  ["Đăng ký", "Chọn luồng tham gia ngày hội hoặc dự thi."],
  ["Nhận mã cá nhân", "Dùng mã khi có thông báo chính thức từ Ban tổ chức."],
  ["Làm hai bài đánh giá", "Khám phá năng lực số và sở thích nghề nghiệp."],
  ["Trải nghiệm và thử sức", "Tham gia các cụm công nghệ và hạng mục phù hợp."],
  ["Nhận hồ sơ", "Xem kết quả cá nhân sau khi được phát hành."],
] as const;

export const faqs = [
  ["Ai có thể tham gia NEXTGEN TECHFEST?", "Chương trình hướng đến học sinh THPT. Giáo viên và nhà trường có thể xem quy trình phối hợp trong mục Trường học ở phần Tin tức."],
  ["Tham gia ngày hội có đồng nghĩa với đăng ký dự thi không?", "Hai luồng đăng ký độc lập. Xem thể lệ của từng hạng mục và đăng ký riêng khi Ban tổ chức mở nhận hồ sơ."],
  ["Hai bài đánh giá gồm những gì?", "Hai bài tập trung vào năng lực số và định hướng nghề nghiệp nền tảng. Thời lượng và cách thực hiện theo hướng dẫn của Ban tổ chức tại điểm ngày hội."],
  ["Có bắt buộc dùng Zalo để tham gia không?", "Website là kênh chính. Zalo không phải điều kiện bắt buộc để tham gia."],
  ["Drone có bay thật tại ngày hội không?", "Thử thách Drone diễn ra hoàn toàn trên phần mềm mô phỏng."],
] as const;

export const guides = [
  { id: "chuan-bi-ngay-hoi", category: "Ngày hội", title: "Chuẩn bị cho buổi trải nghiệm công nghệ", description: "Tra lịch, địa điểm và hướng dẫn check-in do Ban tổ chức công bố.", href: "/ngay-hoi#lich" },
  { id: "chon-hang-muc", category: "Cuộc thi", title: "Tìm hạng mục phù hợp với sở thích", description: "Tra cứu thể lệ, hình thức thi và hạn nộp của các hạng mục đã công bố.", href: "/cuoc-thi" },
  { id: "hai-bai-danh-gia", category: "Đánh giá năng lực", title: "Tìm hiểu cách đánh giá năng lực", description: "Xem nội dung đánh giá và cách theo dõi kết quả sau khi công bố.", href: "/danh-gia" },
] as const;
