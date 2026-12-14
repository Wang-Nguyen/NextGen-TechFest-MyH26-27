import { defaultLevels, digitalGroups, interestGroups, type AssessmentDefinition, type Question, type QuestionOption } from "./assessment-model";

const digitalPrompts: [string, string, string, string, string, string][] = [
  ["ai", "AI đưa ra một trích dẫn chưa từng thấy. Bạn nên làm gì?", "Tìm tài liệu gốc để kiểm tra", "Dùng ngay vì câu chữ thuyết phục", "Hỏi lại cùng một câu rồi tin kết quả", "Dùng bài đăng đầu tiên nhắc đến trích dẫn"],
  ["ai", "Dữ liệu huấn luyện thiếu ví dụ của một nhóm người thường gây rủi ro gì?", "Kết quả có thể kém chính xác với nhóm đó", "Mô hình luôn dự đoán đúng cho mọi nhóm", "Mọi dữ liệu đều tự động trở nên riêng tư", "Không còn cần kiểm thử"],
  ["information", "Nguồn nào giúp kiểm tra thông báo đổi lịch của nhà trường?", "Thông báo mới nhất trên kênh chính thức của trường", "Ảnh chụp không ghi nguồn", "Bình luận có nhiều lượt thích", "Bản sao thiếu ngày đăng"],
  ["information", "Hai bài viết cùng trích dẫn một nguồn. Điều gì cần kiểm tra thêm?", "Một nguồn độc lập và bối cảnh trích dẫn", "Số lần bài được chia sẻ", "Màu nền bài viết", "Số lượng ảnh minh họa"],
  ["safety", "Khi một dịch vụ báo có đăng nhập lạ, bạn nên mở trang nào?", "Trang bảo mật từ ứng dụng hoặc địa chỉ chính thức", "Đường dẫn nhận được từ một tài khoản lạ", "Trang yêu cầu gửi mã xác nhận cho người khác", "Biểu mẫu bất kỳ có logo giống dịch vụ"],
  ["safety", "Vì sao nên dùng mật khẩu khác nhau cho các dịch vụ?", "Giảm việc một mật khẩu bị lộ ảnh hưởng nhiều tài khoản", "Để dịch vụ ghi nhớ mật khẩu của nhau", "Để có thể công khai một mật khẩu", "Để bỏ bước xác minh"],
  ["creation", "Khi muốn dùng ảnh có giấy phép ghi công, bạn cần làm gì?", "Kiểm tra điều kiện giấy phép và ghi công đúng yêu cầu", "Chỉ đổi tên tệp", "Xóa tên tác giả khỏi ảnh", "Đăng lại rồi ghi nguồn sau"],
  ["creation", "Văn bản thay thế cho biểu đồ nên nêu gì?", "Thông tin chính mà biểu đồ truyền tải", "Tên tệp do máy tính tạo", "Màu viền của trang", "Một câu không liên quan đến dữ liệu"],
  ["problem", "Máy chiếu không hiển thị khi bắt đầu trình bày. Kiểm tra gì trước?", "Nguồn điện, dây kết nối và nguồn tín hiệu", "Cài lại hệ điều hành ngay", "Xóa bản trình bày", "Đổi tài khoản email"],
  ["problem", "Cách nào giúp nhóm kiểm thử biểu mẫu đăng ký?", "Thử đầu vào hợp lệ, thiếu mục và sai định dạng", "Chỉ thử một lần với dữ liệu đúng", "Chờ phản hồi của người đăng ký", "Xóa các thông báo lỗi"],
  ["communication", "Khi cộng tác trực tuyến, nên dùng cách nào để phản hồi bản nháp?", "Góp ý ở đoạn liên quan và mô tả cách cải thiện", "Sửa hết nội dung mà không thông báo", "Nhắn nhiều nơi cùng lúc", "Đăng bản nháp lên trang công khai"],
  ["communication", "Để tránh ghi đè tài liệu đang làm nhóm, nên làm gì?", "Dùng tài liệu dùng chung có lịch sử phiên bản", "Mỗi người gửi một bản không ghi ngày", "Chỉnh cùng bản sao đã tải về rồi thay tệp gốc", "Xóa lịch sử sửa đổi sau mỗi lần lưu"],
  ["ai", "Hai việc nào giúp sử dụng công cụ AI có trách nhiệm?", "Kiểm tra thông tin do công cụ tạo", "Nêu rõ phần được AI hỗ trợ khi cần", "Đưa mật khẩu vào lời nhắc", "Dùng kết quả mà không đọc lại"],
  ["information", "Hai dấu hiệu nào giúp đánh giá một bài viết?", "Có tác giả hoặc đơn vị chịu trách nhiệm", "Có dữ liệu gốc kiểm tra được", "Có nhiều câu viết hoa", "Có ảnh nổi bật"],
  ["safety", "Hai cách nào giảm rủi ro khi chia sẻ tài liệu có thông tin cá nhân?", "Giới hạn quyền xem cho người cần", "Ẩn các trường dữ liệu không cần thiết", "Mở công khai để dễ tìm", "Gửi lại qua nhiều nhóm"],
  ["creation", "Hai cách nào làm video hướng dẫn dễ tiếp cận hơn?", "Thêm phụ đề cho lời nói", "Dùng chữ đủ tương phản với nền", "Chỉ truyền thông tin qua màu sắc", "Ẩn phụ đề mặc định ở mọi bản xuất"],
  ["problem", "Hai việc nào hữu ích khi trang bị lỗi gửi biểu mẫu?", "Ghi lại thông báo lỗi và thời điểm xảy ra", "Thử lại sau khi kiểm tra kết nối và bản lưu", "Gửi đồng thời nhiều yêu cầu", "Xóa dữ liệu đầu vào trước khi ghi lại"],
  ["communication", "Hai quy tắc nào giúp cuộc họp trực tuyến hiệu quả?", "Chia sẻ chương trình họp trước", "Ghi lại quyết định và người phụ trách", "Bắt buộc mọi thành viên nói cùng lúc", "Gửi liên kết phòng họp công khai"],
  ["ai", "Bạn dùng AI để dự thảo thông báo ngày hội. Trước khi gửi, nên làm gì?", "Đối chiếu với lịch chính thức và sửa phần sai", "Gửi nguyên bản vì nội dung đọc trôi chảy", "Yêu cầu AI xác nhận chính nó rồi gửi", "Thêm một sự kiện chưa được duyệt"],
  ["information", "Một đoạn video được chia sẻ nói về ngày hội hôm nay. Cách xác minh nào phù hợp?", "Đối chiếu ngày đăng, địa điểm và video gốc", "Tin vào chú thích của bài chia sẻ", "Đếm số lượt xem", "Chỉ xem hình thu nhỏ"],
  ["safety", "Nhóm muốn gửi danh sách học sinh cho người phụ trách. Nên gửi thế nào?", "Chỉ gửi dữ liệu cần thiết bằng quyền truy cập giới hạn", "Bật bất kỳ ai có đường dẫn đều sửa được", "Đăng danh sách trong nhóm công khai", "Đính kèm toàn bộ hồ sơ học sinh"],
  ["creation", "Nhóm phải thiết kế poster để đọc trên điện thoại. Phương án nào phù hợp?", "Ưu tiên thông tin chính và kiểm tra trên màn hình hẹp", "Dùng nhiều cỡ chữ rất nhỏ", "Đưa tất cả điều khoản lên cùng một dòng", "Chuyển toàn bộ chữ thành ảnh mờ"],
  ["problem", "Một thành viên không thể mở tệp của nhóm. Bạn xử lý ra sao?", "Kiểm tra quyền truy cập và thử mở từ tài khoản được cấp quyền", "Đăng tệp vào một nhóm công khai", "Xóa tệp khỏi thư mục", "Gửi mật khẩu tài khoản của mình"],
  ["communication", "Hai bạn tranh luận về nội dung phản hồi. Nhóm nên làm gì?", "Xác định mục tiêu, đối chiếu bằng chứng và ghi thống nhất", "Cắt quyền chỉnh sửa của cả hai ngay", "Ẩn vấn đề trong biên bản", "Chuyển tranh luận sang một nhóm khác"],
];

const digitalExplanations = [
  "Tài liệu gốc cho biết câu trích dẫn có thật, được viết bởi ai và xuất hiện trong bối cảnh nào.",
  "Nếu một nhóm xuất hiện quá ít trong dữ liệu, mô hình có ít ví dụ để học cách dự đoán cho nhóm đó.",
  "Thông báo trên kênh chính thức giúp xác định đúng đơn vị phát hành và phiên bản lịch mới nhất.",
  "Hai bài cùng dẫn một nguồn vẫn dựa vào một bằng chứng. Một nguồn độc lập giúp đối chiếu kết luận.",
  "Mở trang chính thức giúp kiểm tra cảnh báo mà không cần tin vào liên kết do người khác gửi.",
  "Nếu một dịch vụ bị lộ thông tin, mật khẩu riêng giúp giới hạn ảnh hưởng vào tài khoản tại dịch vụ đó.",
  "Giấy phép có thể quy định cách ghi tên tác giả và nguồn. Đổi tên tệp không đáp ứng các điều kiện này.",
  "Văn bản thay thế cần truyền đạt xu hướng hoặc số liệu chính để người đọc hiểu biểu đồ bằng trình đọc màn hình.",
  "Kiểm tra nguồn, dây và tín hiệu trước giúp loại trừ các nguyên nhân phổ biến với ít thao tác nhất.",
  "Kiểm thử cả dữ liệu đúng, thiếu và sai định dạng giúp xác minh đường đi thành công lẫn thông báo lỗi.",
  "Góp ý ngay tại đoạn liên quan giúp người viết hiểu vấn đề và biết cách xử lý.",
  "Một tài liệu có lịch sử phiên bản cho phép xem ai đã sửa gì và khôi phục nếu có ghi đè.",
  "Kiểm chứng giúp phát hiện sai sót. Minh bạch về phần được AI hỗ trợ giúp người đọc hiểu quy trình tạo nội dung.",
  "Tác giả cho biết ai chịu trách nhiệm. Dữ liệu gốc giúp người đọc tự đối chiếu kết luận của bài viết.",
  "Giới hạn người xem và lược bỏ dữ liệu thừa giúp giảm cả số người tiếp cận lẫn lượng thông tin có thể bị lộ.",
  "Phụ đề chuyển lời nói thành văn bản. Độ tương phản phù hợp giúp đọc chữ trong nhiều điều kiện.",
  "Thông báo lỗi và thời điểm giúp khoanh vùng sự cố. Kiểm tra kết nối và bản lưu trước khi thử lại giúp tránh gửi trùng.",
  "Chương trình họp giúp mọi người chuẩn bị. Biên bản quyết định cho biết ai làm việc gì sau cuộc họp.",
  "Lịch chính thức xác nhận các chi tiết có thể thay đổi. Văn phong trôi chảy không xác nhận ngày giờ.",
  "Ngày đăng, địa điểm và video gốc giúp phát hiện tư liệu cũ được chia sẻ lại với chú thích mới.",
  "Chia sẻ dữ liệu tối thiểu theo quyền hạn chế đáp ứng công việc và giúp bảo vệ thông tin học sinh.",
  "Thử trên màn hình hẹp làm rõ phần chữ quá nhỏ hoặc bị cắt, để nhóm ưu tiên lại nội dung chính.",
  "Kiểm tra từ tài khoản được cấp quyền giúp tái hiện vấn đề mà không phải công khai tệp hoặc chia sẻ mật khẩu.",
  "Xác định mục tiêu và đối chiếu bằng chứng giúp phân biệt sở thích với lỗi thực tế. Ghi thống nhất để cả nhóm áp dụng.",
];

function options(labels: string[]) {
  return labels.map((label, index) => ({ id: `o${index + 1}`, label }));
}

const digital: Question[] = digitalPrompts.map(([group, prompt, ...labels], index) => ({
  id: `d${index + 1}`, type: index < 12 ? "single" : index < 18 ? "multiple" : "scenario",
  group, prompt, options: options(labels), answer: index >= 12 && index < 18 ? ["o1", "o2"] : ["o1"],
  scoring: index >= 12 && index < 18 ? "partial" : "exact", weight: 1,
  explanation: digitalExplanations[index],
  difficulty: index < 12 ? "basic" : "intermediate",
}));

for (const [group, prompt, labels] of [
  ["information", "Sắp xếp các bước kiểm chứng một thông báo.", ["Tìm bài đăng gốc", "Kiểm tra ngày và tác giả", "Đối chiếu nguồn độc lập", "Chia sẻ kèm kết luận"]],
  ["creation", "Sắp xếp các bước xuất bản tài liệu dễ đọc.", ["Xác định người đọc", "Viết bản nháp", "Thử trên điện thoại và rà soát", "Công bố bản sửa"]],
  ["problem", "Sắp xếp các bước xử lý sự cố thiết bị.", ["Ghi nhận triệu chứng", "Liệt kê nguyên nhân khả dĩ", "Thử từng nguyên nhân", "Xác nhận thiết bị hoạt động lại"]],
] as const) digital.push({ id: `d${digital.length + 1}`, type: "ordering", group, prompt, options: options([...labels]),
  answer: ["o1", "o2", "o3", "o4"], scoring: "exact", weight: 1, explanation: labels.join(" → "), difficulty: "intermediate" });

for (const [group, image, alt, prompt, right, wrong] of [
  ["creation", "robot", "Học sinh cùng quan sát mô hình robot trên bàn.", "Nếu dùng ảnh này trong bài viết, văn bản thay thế nào phù hợp?",
    "Học sinh làm việc cùng mô hình robot tại khu trải nghiệm.", "Ảnh số 001"],
  ["safety", "ai", "Người hướng dẫn cùng học sinh xem nội dung trên màn hình.", "Trước khi đăng ảnh có người và màn hình nhìn rõ, nên ưu tiên điều gì?",
    "Kiểm tra sự đồng ý và che thông tin cá nhân nếu xuất hiện", "Chỉ chỉnh màu ảnh sáng hơn"],
  ["information", "event", "Ảnh toàn cảnh một khu triển lãm công nghệ.", "Ảnh có đủ để khẳng định lịch mở cửa không?",
    "Cần đối chiếu với lịch chính thức có ngày giờ", "Có thể suy ra giờ mở cửa từ ánh sáng trong ảnh"],
] as const) digital.push({ id: `d${digital.length + 1}`, type: "image", group, prompt, image: { src: `/techfest/prototype/${image}.webp`, alt },
  options: options([right, wrong]), answer: ["o1"], scoring: "exact", weight: 1, explanation: right });

const likes = {
  R: ["Lắp thử một mạch điện đơn giản", "Sửa một cơ cấu truyền động", "Đo và cắt vật liệu để làm mô hình", "Vận hành thiết bị thực hành", "Lắp ráp các chi tiết của một giá đỡ"],
  I: ["Tìm nguyên nhân của một hiện tượng", "So sánh dữ liệu từ hai thí nghiệm", "Đặt giả thuyết và kiểm chứng", "Đọc tài liệu để giải một câu hỏi khoa học", "Phân tích mẫu dữ liệu có điểm bất thường"],
  A: ["Thiết kế một bộ nhận diện", "Viết kịch bản cho video ngắn", "Vẽ minh họa cho một bài học", "Biên tập âm thanh cho một câu chuyện", "Tạo bố cục cho một triển lãm"],
  S: ["Hướng dẫn bạn mới làm quen với công cụ", "Chuẩn bị hoạt động cho một nhóm học sinh", "Giải thích lại một chủ đề cho bạn cùng lớp", "Hỗ trợ thành viên gặp khó khăn", "Lắng nghe và tổng hợp nhu cầu của người dùng"],
  E: ["Trình bày ý tưởng để huy động nguồn lực", "Thương lượng nhiệm vụ giữa các nhóm", "Điều phối một buổi giới thiệu dự án", "Phụ trách ra quyết định cho nhóm", "Lập kế hoạch truyền thông cho sự kiện"],
  C: ["Lập bảng kiểm thiết bị", "Chuẩn hóa cách đặt tên tệp", "Theo dõi tiến độ bằng bảng dữ liệu", "Sắp xếp lịch theo mốc và thứ tự ưu tiên", "Đối chiếu danh sách với biểu mẫu"],
};
const career: Question[] = Object.entries(likes).flatMap(([group, prompts]) => prompts.map((prompt, index) => ({
  id: `likert-${group.toLowerCase()}${index + 1}`, type: "likert" as const, group, prompt,
  options: [], answer: [], scoring: "interest" as const, weight: 1, difficulty: "basic" as const,
})));

const preferences: [keyof typeof interestGroups, string, keyof typeof interestGroups, string][] = [
  ["R", "Lắp cảm biến cho mô hình", "I", "Đọc và phân tích số đo của cảm biến"],
  ["A", "Thiết kế bộ tranh trưng bày", "S", "Hướng dẫn khách làm một hoạt động"],
  ["E", "Giới thiệu dự án trước hội đồng", "C", "Chuẩn bị hồ sơ dự án theo biểu mẫu"],
  ["R", "Chế tạo giá đỡ cho thiết bị", "A", "Thiết kế hình dáng cho thiết bị"],
  ["I", "Kiểm chứng giả thuyết từ dữ liệu", "E", "Điều phối buổi thảo luận về dự án"],
  ["S", "Giải đáp câu hỏi của các nhóm", "C", "Tổng hợp câu hỏi thành danh mục có thể tra cứu"],
];
const preferencePrompts = [
  "Với một bộ cảm biến mới, bạn muốn làm việc nào hơn?",
  "Khi chuẩn bị gian hàng, bạn muốn đảm nhận phần việc nào hơn?",
  "Trước buổi báo cáo dự án, bạn muốn phụ trách việc nào hơn?",
  "Khi lên ý tưởng cho một thiết bị, nhiệm vụ nào thu hút bạn hơn?",
  "Trong buổi tìm hiểu một chủ đề mới, bạn hứng thú với hoạt động nào hơn?",
  "Sau ngày trải nghiệm, bạn thích hỗ trợ khách tham quan theo cách nào hơn?",
];
const preferenceIcons: Record<keyof typeof interestGroups, QuestionOption["icon"]> = {
  R: "tools", I: "science", A: "art", S: "people", E: "people", C: "plan",
};
for (const [index, [a, left, b, right]] of preferences.entries()) career.push({
  id: `preference-${career.length + 1}`, type: "preference", group: "interest", prompt: preferencePrompts[index],
  options: [{ id: "a", label: left, group: a, weight: 1, icon: preferenceIcons[a] },
    { id: "b", label: right, group: b, weight: 1, icon: preferenceIcons[b] }],
  answer: [], scoring: "interest", weight: 1,
});

const scenarios = [
  ["teamwork", "Hai thành viên chưa thống nhất phần việc.", "Hỏi khả năng và thời gian của từng người trước khi phân công.", "Chia đều trước rồi hẹn điều chỉnh theo phản hồi.", "Giữ nguyên phân công dù biết có người không thể tham gia."],
  ["teamwork", "Một bạn mới tham gia giữa dự án.", "Giới thiệu mục tiêu, tài liệu và người hỗ trợ để bạn bắt đầu.", "Gửi thư mục tài liệu và trả lời nếu bạn hỏi.", "Chờ bạn tự phát hiện tất cả quy ước."],
  ["teamwork", "Bạn thấy tiến độ đội có nguy cơ trễ.", "Báo sớm, cùng xem nguyên nhân và thống nhất hỗ trợ.", "Nhắc mọi người xem lại lịch.", "Chờ đến hạn cuối mới thông báo."],
  ["problem", "Ứng dụng mẫu có lỗi khi nhận tệp.", "Ghi lại điều kiện tái hiện và thử từng nguyên nhân.", "Thử tệp khác để tìm cách tiếp tục tạm thời.", "Đổi toàn bộ công cụ ngay."],
  ["problem", "Kết quả đo khác dự kiến.", "Kiểm tra thiết bị và lặp lại phép đo trước khi kết luận.", "Xin ý kiến rồi lặp phép đo một lần.", "Bỏ các số liệu khác dự kiến."],
  ["problem", "Thời gian thực hiện dự án bị giảm.", "Giữ mục tiêu chính và ưu tiên phần có tác động lớn nhất.", "Bớt vài phần dễ bỏ rồi xem tiến độ.", "Giữ đầy đủ tất cả yêu cầu."],
  ["learning", "Nhóm đổi sang công cụ bạn chưa biết.", "Học thao tác thiết yếu, thử trên dữ liệu mẫu và hỏi khi vướng.", "Đọc tài liệu rồi làm cùng một bạn.", "Đợi đến hạn mới bắt đầu tìm hiểu."],
  ["learning", "Người dùng góp ý bản mẫu khó sử dụng.", "Tìm chỗ gây vướng và thử thay đổi với người dùng.", "Giải thích cách sử dụng rồi ghi lại yêu cầu.", "Bỏ qua ý kiến vì bản mẫu chạy được."],
  ["learning", "Bạn thất bại ở bài trình bày thử.", "Chọn lỗi cụ thể để luyện lại và xin phản hồi lần nữa.", "Đọc lại nội dung và tập thêm một lượt.", "Không tham gia lần tập tiếp theo."],
] as const;
for (const [group, prompt, ...labels] of scenarios) career.push({
  id: `career-${career.length + 1}`, type: "career", group, prompt: `${prompt} Bạn sẽ ưu tiên cách nào?`,
  options: options([...labels]).map((option, index) => ({ ...option, weight: [1, .5, 0][index] })),
  answer: [], scoring: "rubric", weight: 1, difficulty: "intermediate",
});

export const assessmentDemos: AssessmentDefinition[] = [
  { title: "Bản nháp thẩm định – Năng lực số", track: "digital", purpose: "Khám phá cách vận dụng công nghệ và AI trong học tập.",
    instructions: "Đọc kỹ yêu cầu mỗi câu. Có thể đánh dấu câu muốn xem lại trước khi nộp.", minutes: 25, timed: true, attemptLimit: 1,
    shuffleOptions: true, shuffleQuestions: false, levels: defaultLevels, questions: digital,
    groupWeights: Object.fromEntries(Object.keys(digitalGroups).map(group => [group, 1])),
    recommendations: { ai: ["So sánh kết quả AI với tài liệu gốc"], information: ["Luyện đối chiếu ngày và nguồn tin"],
      safety: ["Rà lại quyền truy cập tài liệu"], creation: ["Thử viết văn bản thay thế"], problem: ["Ghi lại các bước kiểm thử"], communication: ["Tập góp ý có dẫn chứng"] } },
  { title: "Bản nháp thẩm định – Nghề nghiệp nền tảng", track: "career", purpose: "Khám phá sở thích nghề nghiệp và kỹ năng trong tình huống học tập.",
    instructions: "Chọn theo sở thích thực tế. Các câu hỏi sở thích không có đáp án đúng sai.", minutes: 18, timed: false, attemptLimit: 1,
    shuffleOptions: true, shuffleQuestions: false, questions: career, recommendations: {
      R: ["Kỹ thuật cơ điện"], I: ["Khoa học dữ liệu"], A: ["Thiết kế truyền thông"], S: ["Giáo dục"], E: ["Quản trị dự án"], C: ["Nghiệp vụ vận hành"],
      teamwork: ["Thử phân vai và hẹn một lần rà soát giữa dự án."],
      problem: ["Viết giả thuyết và thử từng nguyên nhân trên dữ liệu mẫu."],
      learning: ["Chọn một thao tác mới và thực hành lại theo phản hồi."],
    } },
];
