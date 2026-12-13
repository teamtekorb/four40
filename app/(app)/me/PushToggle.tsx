"use client";
import { useState } from "react";
import { savePushSubscription } from "./actions";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function PushToggle({ vapidKey }: { vapidKey: string }) {
  const [status, setStatus] = useState("");
  if (!vapidKey) return <p className="text-amber-700">Alerts are not set up on the server yet (VAPID keys missing).</p>;

  async function enable() {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setStatus("This browser does not support alerts. On iPhone, open the app from the Home Screen.");
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setStatus("Notifications were blocked in the browser settings."); return; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey) });
      await savePushSubscription(JSON.parse(JSON.stringify(sub)));
      setStatus("Alerts are on for this device.");
    } catch (e) {
      setStatus("Could not turn on alerts: " + (e as Error).message);
    }
  }

  return (
    <div className="space-y-2">
      <button onClick={enable} className="btn-primary">Turn on reply alerts on this device</button>
      {status && <p className="text-slate-600">{status}</p>}
    </div>
  );
}
