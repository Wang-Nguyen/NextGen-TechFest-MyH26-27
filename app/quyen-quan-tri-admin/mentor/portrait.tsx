"use client";

import Image from "next/image";
import { ImagePlus, UserRound } from "lucide-react";
import { useEffect, useState } from "react";

export default function Portrait({ current }: { current?: string }) {
  const [preview, setPreview] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const src = preview || current;
  return <div className="mentor-portrait">
    {src ? <Image className="mentor-profile-photo" src={src} width={116} height={116} unoptimized alt="Ảnh chân dung Mentor"/> :
      <span className="mentor-profile-photo"><UserRound size={44}/></span>}
    <label>
      <ImagePlus size={16} aria-hidden/>{src ? "Đổi ảnh" : "Chọn ảnh"}
      <input type="file" name="photo" required={!current} accept="image/jpeg,image/webp,image/png"
        onChange={event => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          const invalid = file && (file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type));
          input.setCustomValidity(invalid ? "Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB." : "");
          if (invalid) input.reportValidity();
          setPreview(file && !invalid ? URL.createObjectURL(file) : "");
        }}/>
    </label>
    <small>JPG, PNG, WebP<br/>Tối đa 5 MB</small>
  </div>;
}
