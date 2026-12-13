"use client";
import { useEffect, useState } from "react";

// Records when the form was opened, to filter out bots that submit instantly.
export function Stamp() {
  const [t, setT] = useState("");
  useEffect(() => setT(String(Date.now())), []);
  return <input type="hidden" name="t" value={t} />;
}
