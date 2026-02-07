# -*- coding: utf-8 -*-
{
    "name": "Web Push Notify",
    "version": "16.0.1.0.0",
    "category": "Tools",
    "summary": "Browser Web Push notifications (manual call + scheduled + repeat + H-1).",
    "author": "OneERP / Custom",
    "license": "LGPL-3",
    "depends": ["base", "web"],
    "data": [
        "security/ir.model.access.csv",
        "views/web_push_subscription_views.xml",
        "views/web_push_alert_views.xml",
        "views/web_push_send_wizard_views.xml",
        "views/res_config_settings_views.xml",
        "views/menu_views.xml",
        "data/ir_cron.xml",
    ],
    "assets": {
        "web.assets_backend": [
            "web_push_notify/static/src/js/web_push_client.js",
        ],
    },
    "application": True,
    "installable": True,
}
