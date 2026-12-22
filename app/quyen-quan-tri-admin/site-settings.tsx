import { libraryFiles, rows, siteSettings } from "@/lib/admin-operations";
import { navigation, publicPaths } from "@/lib/site-options";
import OperationForm from "./operation-form";

export default function SiteSettings(){
  const {options:o,revision}=siteSettings();
  const history=rows("SELECT revision,created FROM ops_site_settings ORDER BY revision DESC LIMIT 20");
  return <details className="ops-block site-settings">
    <summary>Cấu hình website · Phiên bản {revision}</summary>
    <OperationForm module="content" operation="site-settings" label="Áp dụng cấu hình" showCancel={false}
      confirmation={{message:"Áp dụng thay đổi trên website công khai?",actionLabel:"Áp dụng"}}>
      <input type="hidden" name="baseRevision" value={revision}/>
      <fieldset><legend>Điều hướng và liên hệ</legend>
        {navigation.map(([path],i)=><label key={path}>{path}<input name={"menu"+i} defaultValue={o.labels[i]} required maxLength={24}/></label>)}
        <label>Email liên hệ<input type="email" name="contact" defaultValue={o.contact}/></label>
      </fieldset>
      <fieldset><legend>Trang chủ và lịch hiển thị</legend>
        <label>Giới thiệu<textarea name="intro" required maxLength={280} defaultValue={o.intro}/></label>
        <label>Ảnh bìa<select name="banner" defaultValue={o.banner}><option value="">Bộ ảnh mặc định</option>
          {libraryFiles().filter(file=>file.mime.startsWith("image/")).map(file=><option key={file.id} value={file.id}>{file.name}</option>)}
        </select></label>
        <label>Mô tả ảnh<input name="alt" defaultValue={o.alt} maxLength={160}/></label>
        <label>Nhãn nút chính<input name="cta" defaultValue={o.cta} required maxLength={48}/></label>
        <label>Đường dẫn<select name="destination" defaultValue={o.destination}>
          {[...publicPaths,"/ngay-hoi#lich"].map(path=><option key={path}>{path}</option>)}
        </select></label>
        <label>Từ ngày<input type="date" name="start" defaultValue={o.start}/></label>
        <label>Đến hết ngày<input type="date" name="end" defaultValue={o.end}/></label>
        <label>Tiêu đề phát trực tiếp<input name="streamTitle" defaultValue={o.streamTitle} maxLength={120}/></label>
        <label>Mã video YouTube<input name="video" defaultValue={o.video} maxLength={11}/></label>
      </fieldset>
      {history.length>1 && <label>Khôi phục thay cho nội dung vừa nhập<select name="restore" defaultValue="">
        <option value="">Giữ nội dung vừa nhập</option>
        {history.slice(1).map(row=><option key={row.revision} value={String(row.revision)}>Phiên bản {row.revision} · {new Date(Number(row.created)).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</option>)}
      </select></label>}
      <label><input type="checkbox" name="rights"/> Tôi xác nhận ảnh và video đã được duyệt và có quyền sử dụng.</label>
    </OperationForm>
  </details>;
}
