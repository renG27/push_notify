/* web_push_notify service worker */
self.addEventListener("push", function (event) {
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch (e) {
        data = { title: "Notification", body: event.data ? event.data.text() : "" };
    }

    const title = data.title || "Notification";
    const body = data.body || "";
    const url = data.url || "/web";
    const alertId = data.alert_id || null;

    const options = {
        body: body,
        data: { url: url, alert_id: alertId },
    };

    event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", function (event) {
    event.notification.close();
    const payload = event.notification.data || {};
    const url = payload.url || "/web";

    event.waitUntil(
        (async () => {
            const allClients = await clients.matchAll({ type: "window", includeUncontrolled: true });
            for (const client of allClients) {
                if ("focus" in client) {
                    client.focus();
                    return;
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(url);
            }
        })()
    );
});
