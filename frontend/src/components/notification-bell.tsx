"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { onAuthStateChanged, type Unsubscribe } from "firebase/auth";
import { Bell, CheckCheck } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase";
import {
  fetchNotifications,
  markNotificationRead,
  subscribeToNotifications,
  type CaseNotification,
} from "@/lib/notifications";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<CaseNotification[]>([]);

  useEffect(() => {
    let active = true;
    let stopAuth: Unsubscribe | undefined;
    let stopSnapshot: Unsubscribe | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;

    async function refresh() {
      try {
        const rows = await fetchNotifications();
        if (active) setNotifications(rows);
      } catch {
        if (active) setNotifications([]);
      }
    }

    function poll() {
      void refresh();
      timer = setInterval(() => void refresh(), 15_000);
    }

    const auth = getFirebaseAuth();
    if (!auth) poll();
    else {
      stopAuth = onAuthStateChanged(auth, (user) => {
        stopSnapshot?.();
        stopSnapshot = null;
        if (timer) clearInterval(timer);
        timer = undefined;
        if (!user) poll();
        else {
          stopSnapshot = subscribeToNotifications(setNotifications, poll);
          if (!stopSnapshot) poll();
        }
      });
    }
    return () => {
      active = false;
      stopAuth?.();
      stopSnapshot?.();
      if (timer) clearInterval(timer);
    };
  }, []);

  const unreadCount = notifications.filter((notification) => !notification.read).length;
  async function openNotification(notification: CaseNotification) {
    if (!notification.read) await markNotificationRead(notification.id);
    setOpen(false);
  }

  return (
    <div className="notification-wrap">
      <button
        type="button"
        className="icon-button notification-button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={open}
        aria-controls="notification-panel"
        onClick={() => setOpen((current) => !current)}
      >
        <Bell size={18} />{unreadCount > 0 && <i aria-hidden="true" />}
      </button>
      {open && <section id="notification-panel" className="notification-panel" aria-label="Your notifications">
        <div className="notification-panel-heading"><div><small>YOUR CASEFILE</small><strong>Notifications</strong></div><span>{unreadCount} new</span></div>
        {notifications.length === 0 ? <div className="notification-empty"><CheckCheck size={18} /><strong>All caught up</strong><span>Updates about your Leads and handovers will appear here.</span></div> :
          <ul>{notifications.map((notification) => <li key={notification.id} className={notification.read ? "is-read" : "is-unread"}>
            <Link href={notification.link} onClick={() => void openNotification(notification)}>
              <span className="notification-dot" aria-hidden="true" />
              <span><strong>{notification.title}</strong><small>{notification.body}</small></span>
            </Link>
          </li>)}</ul>}
      </section>}
    </div>
  );
}
