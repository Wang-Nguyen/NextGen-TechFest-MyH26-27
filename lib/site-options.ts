export const navigation=[
  ["/gioi-thieu","Giới thiệu"],["/ngay-hoi","Ngày hội"],["/cuoc-thi","Cuộc thi"],
  ["/danh-gia","Đánh giá năng lực"],["/dat-lich","Đặt lịch"],["/tin-tuc","Tin tức"],["/huong-dan","Hướng dẫn"]
] as const;
export const publicPaths=["/",...navigation.map(([path])=>path),"/cong-truong","/trung-tam-tai-nguyen"];
export type SiteOptions={
  labels:string[]; intro:string; contact:string; banner:string; alt:string; cta:string; destination:string;
  start:string; end:string; video:string; streamTitle:string;
};
export const defaults:SiteOptions={
  labels:navigation.map(([,label])=>label),
  intro:"Trực tiếp trải nghiệm AI, Robotics và sáng tạo số. Thi đấu cùng bạn bè và khám phá năng lực của chính mình.",
  contact:"",banner:"",alt:"",cta:"Xem lịch ngày hội",destination:"/ngay-hoi#lich",
  start:"",end:"",video:"",streamTitle:""
};
export function campaignActive(options:SiteOptions, now=Date.now()){
  return (!options.start || Date.parse(options.start+"T00:00:00+07:00")<=now) &&
    (!options.end || Date.parse(options.end+"T23:59:59.999+07:00")>=now);
}
