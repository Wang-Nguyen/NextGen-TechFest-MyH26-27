import writeXlsxFile from "write-excel-file/node";
import { mentorList,mentorSlots,slotTime } from "./booking";

export function bookingWorkbook(viewer?:import("./admin-operations").Viewer){
  const booked=mentorSlots(undefined,viewer).filter(s=>s.participant);
  function sheet(name:string,items:typeof booked){
    const headers=["Thời gian (GMT+7)","Mentor","Người đặt","Email","Điện thoại","Địa điểm","Trạng thái"];
    const values=items.map(s=>[slotTime(s),s.name,[s.last_name,s.first_name].filter(Boolean).join(" "),s.participant,s.phone,s.venue,s.consultation==="done"?"Đã tư vấn":s.consultation?"Đã xác nhận":"Chờ xác nhận"]);
    return {sheet:name,stickyRowsCount:1,columns:[31,28,28,38,18,40,22].map(width=>({width})),
      data:[headers,...values].map((row,i)=>row.map(value=>({type:String,value:String(value??""),fontWeight:i===0?"bold" as const:undefined})))};
  }
  return writeXlsxFile([sheet("Tổng hợp",booked),...mentorList(viewer).map((m,i)=>{
    const label=(i+1)+" - "+String(m.name).replace(/[\\/:*?\[\]'\x00-\x1f]/g," ").trim();
    const name=label.slice(0,31).replace(/[\uD800-\uDBFF]$/,"").trim();
    return sheet(name,booked.filter(s=>s.mentor===m.id));
  })]).toBuffer();
}
