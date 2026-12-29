// Only pass SQL column expressions or bind placeholders. Two NULLs mean
// an unassigned account accessing an unassigned program.
export function sameProgramUnit(kind: string, program: string, staff: string) {
  return `((SELECT pu.school_id FROM ops_program_units pu WHERE pu.kind=${kind} AND pu.program=${program}) IS NULL
    AND NOT EXISTS (SELECT 1 FROM ops_staff_units su WHERE su.staff=${staff}))
    OR EXISTS (SELECT 1 FROM ops_staff_units su WHERE su.staff=${staff}
      AND su.school_id=(SELECT pu.school_id FROM ops_program_units pu WHERE pu.kind=${kind} AND pu.program=${program}))`;
}
