import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowUpRight, ClipboardList, Save, UsersRound } from "lucide-react";
import { adminViewer, isSuperAdmin, unitDetails, viewerRoleLabel } from "@/lib/admin-operations";
import { adminPath } from "@/lib/admin-path";
import { adminCookieName } from "@/lib/store";
import { isMailPreview } from "@/lib/mail";
import AdminBackLink from "../../admin-back-link";
import AdminWorkspace from "../../admin-workspace";
import OperationForm from "../../operation-form";
import { adminModuleLinks, moduleTitles, programManagementPath } from "../../panels";

export const metadata = {title:"Chi tiết đơn vị"};
const types:Record<string,string>={events:"Ngày hội",contests:"Cuộc thi",tests:"Đề tài liệu",online:"Đánh giá trực tuyến"};

export default async function UnitPage({params,searchParams}:{
  params:Promise<{id:string}>; searchParams:Promise<{view?:string}>;
}) {
  const viewer=adminViewer((await cookies()).get(adminCookieName)?.value);
  const list=adminPath+"?m=schools";
  if (!viewer) redirect(list);
  const {id}=await params;
  const data=unitDetails(viewer,id);
  if (!data) notFound();
  const {unit,programs,accounts}=data;
  const people=(await searchParams).view==="tai-khoan";
  const href=adminPath+"/don-vi/"+encodeURIComponent(id);
  return <AdminWorkspace name={viewer.name} role={viewerRoleLabel(viewer)} title={moduleTitles.schools}
    current="schools" links={adminModuleLinks(viewer)} mailPreview={isSuperAdmin(viewer) && isMailPreview()}>
    <div className="unit-page" data-color="mint">
      <header className="admin-page-intro"><AdminBackLink href={list} destination="danh sách đơn vị"/><h1>{unit.label}</h1></header>
      <section className="ops-block unit-edit">
        <OperationForm module="schools" operation="school-edit" record={id} label="Lưu thay đổi"
          showCancel={false} buttonIcon={<Save size={16} aria-hidden/>} successHref={list}>
          <label className="ops-field">Tên trường hoặc đơn vị
            <input key={String(unit.label)} name="label" defaultValue={String(unit.label)} maxLength={160} required/>
          </label>
        </OperationForm>
      </section>
      <section className="ops-block unit-links">
        <nav aria-label="Nội dung của đơn vị">
          <Link href={href} aria-current={!people ? "page":undefined}><ClipboardList size={17}/>Chương trình <span>{programs.length}</span></Link>
          <Link href={href+"?view=tai-khoan"} aria-current={people ? "page":undefined}><UsersRound size={17}/>Tài khoản <span>{accounts.length}</span></Link>
        </nav>
        {people ? accounts.length ? <ul>{accounts.map(a=><li key={String(a.id)}>
          <div><strong>{a.label}</strong><small>{a.username}</small></div>
          <span>{a.active ? "Đang hoạt động":"Đã khóa"}</span>
        </li>)}</ul> : <p className="supporting">Chưa có tài khoản được gán cho đơn vị này.</p>
        : programs.length ? <ul>{programs.map(p=>{
          const kind=String(p.kind), key=String(p.id);
          const path=kind==="events" || kind==="contests" ? programManagementPath(kind,key)
            : kind==="online" ? adminPath+"/danh-gia-truc-tuyen/"+key : adminPath+"/danh-gia-truc-tuyen/ngan-hang/"+key;
          return <li key={kind+key}><Link href={path}><div><strong>{p.title}</strong><small>{types[kind]}</small></div><ArrowUpRight size={18}/></Link></li>;
        })}</ul> : <p className="supporting">Chưa có chương trình được gán cho đơn vị này.</p>}
      </section>
    </div>
  </AdminWorkspace>;
}
