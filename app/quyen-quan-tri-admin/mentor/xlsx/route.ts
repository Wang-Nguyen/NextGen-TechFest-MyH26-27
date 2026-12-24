import { operator } from "../access";
import { audit } from "@/lib/admin-operations";
import { bookingWorkbook } from "@/lib/mentor-workbook";

export async function GET(){
  const viewer=await operator();
  if(!viewer) return new Response(null,{status:403});
  const file=await bookingWorkbook(viewer);
  audit(viewer,"mentor.export","bookings");
  return new Response(new Uint8Array(file),{headers:{
    "Content-Disposition":'attachment; filename="lich-mentor.xlsx"',
    "Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Cache-Control":"private, no-store",
  }});
}
