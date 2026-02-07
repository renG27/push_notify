/** @odoo-module **/

import { registry } from "@web/core/registry";
import { rpc } from "@web/core/network/rpc";
import { _t } from "@web/core/l10n/translation";
import { browser } from "@web/core/browser/browser";

function urlBase64ToUint8Array(base64String) {
    if (base64String.includes("BEGIN PUBLIC KEY")) {
        throw new Error("VAPID public key is PEM. Please store URL-safe base64 public key for browser subscribe.");
    }
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/\-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

async function ensureServiceWorker() {
    if (!("serviceWorker" in navigator)) {
        throw new Error("Service Worker not supported in this browser.");
    }
    const swUrl = "/web_push_notify/static/src/sw.js";
    const reg = await navigator.serviceWorker.register(swUrl, { scope: "/" });
    return reg;
}

async function ensurePushSubscription(reg) {
    if (!("PushManager" in window)) {
        throw new Error("Push not supported in this browser.");
    }
    const existing = await reg.pushManager.getSubscription();
    if (existing) return existing;

    const vapidPublicKey = await rpc("/web/dataset/call_kw", {
        model: "web.push.subscription",
        method: "get_vapid_public_key",
        args: [],
        kwargs: {},
    });

    if (!vapidPublicKey) {
        throw new Error("VAPID public key is not configured (Settings → Web Push Notification).");
    }

    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    return await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
    });
}

async function registerSubscriptionToServer(sub) {
    const json = sub.toJSON();
    const payload = {
        endpoint: json.endpoint,
        keys: json.keys,
        user_agent: navigator.userAgent,
        browser: (browser && browser.name) ? browser.name : "",
    };
    await rpc("/web/dataset/call_kw", {
        model: "web.push.subscription",
        method: "register_from_browser",
        args: [payload],
        kwargs: {},
    });
}

async function enableNotifications(env) {
    try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
            env.services.notification.add(_t("Notification permission denied."), { type: "warning" });
            return;
        }
        const reg = await ensureServiceWorker();
        const sub = await ensurePushSubscription(reg);
        await registerSubscriptionToServer(sub);
        env.services.notification.add(_t("Notifications enabled for this browser."), { type: "success" });
    } catch (e) {
        console.error(e);
        env.services.notification.add(_t("Failed to enable notifications: ") + (e && e.message ? e.message : e), { type: "danger" });
    }
}

async function disableNotifications(env) {
    try {
        const regs = await navigator.serviceWorker.getRegistrations();
        let any = false;
        for (const reg of regs) {
            const sub = await reg.pushManager.getSubscription();
            if (sub) {
                const json = sub.toJSON();
                await rpc("/web/dataset/call_kw", {
                    model: "web.push.subscription",
                    method: "deactivate_current_browser",
                    args: [json.endpoint],
                    kwargs: {},
                });
                await sub.unsubscribe();
                any = true;
            }
        }
        env.services.notification.add(any ? _t("Notifications disabled for this browser.") : _t("No subscription found in this browser."), { type: "info" });
    } catch (e) {
        console.error(e);
        env.services.notification.add(_t("Failed to disable notifications: ") + (e && e.message ? e.message : e), { type: "danger" });
    }
}

registry.category("user_menuitems").add("web_push_notify_enable", {
    description: _t("Enable Notifications"),
    sequence: 80,
    callback: (env) => enableNotifications(env),
});

registry.category("user_menuitems").add("web_push_notify_disable", {
    description: _t("Disable Notifications"),
    sequence: 81,
    callback: (env) => disableNotifications(env),
});
