"use client";

import { useId, useState } from "react";
import { Search, UserPlus, X } from "lucide-react";

export type WorkPerson = { id: string; name: string; detail: string };

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d").trim();
}

export default function WorkPeople({ people, label, name, description, initial = [], single = false }: {
  people: WorkPerson[]; label: string; name: string; description: string; initial?: string[]; single?: boolean;
}) {
  const [chosen, setChosen] = useState(initial);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const list = useId();
  const candidates = people.filter(p => !chosen.includes(p.id) &&
    normalize(p.name + " " + p.detail).includes(normalize(query)));
  const selected = people.filter(p => chosen.includes(p.id));

  return <div className="work-people" role="group" aria-label={label}>
    <div className="work-role"><strong>{label}</strong>{!single && <span>{selected.length} người</span>}</div>
    <p>{description}</p>
    {selected.map(person => <div key={person.id} className="work-person">
      <input type="hidden" name={name} value={person.id} />
      <div><strong>{person.name}</strong><small>{person.detail}</small></div>
      <button type="button" aria-label={`Bỏ ${person.name} khỏi ${label}`} onClick={() => setChosen(chosen.filter(id => id !== person.id))}>
        <X size={17} aria-hidden />
      </button>
    </div>)}
    {(!single || !chosen.length) && <>
      <button className="work-add" type="button" aria-expanded={open} aria-controls={list}
        onClick={() => { setOpen(!open); setQuery(""); }}>
        <UserPlus size={17} aria-hidden />{open ? "Đóng danh sách" : "Chọn người"}
      </button>
      <div id={list} hidden={!open}>
        {open && <>
          <label className="work-search"><Search size={17} aria-hidden />
            <input type="search" aria-label={"Tìm người " + label.toLowerCase()} value={query}
              placeholder="Tìm tên, tài khoản, vai trò hoặc đơn vị"
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter") e.preventDefault();
                if (e.key === "Escape") {e.preventDefault(); setOpen(false);}
              }} />
          </label>
          <div className="work-options">
            {candidates.map(p => <button key={p.id} type="button" onClick={() => {
              setChosen(single ? [p.id] : [...chosen,p.id]);
              setQuery("");
              setOpen(false);
            }}><strong>{p.name}</strong><small>{p.detail}</small></button>)}
            {!candidates.length && <p>Không còn tài khoản phù hợp.</p>}
          </div>
        </>}
      </div>
    </>}
  </div>;
}
