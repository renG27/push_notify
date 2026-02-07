# -*- coding: utf-8 -*-
import logging
from odoo import api, fields, models, _
from odoo.exceptions import AccessError, UserError

_logger = logging.getLogger(__name__)


class WebPushSubscription(models.Model):
    _name = "web.push.subscription"
    _description = "Web Push Subscription"
    _order = "active desc, last_seen desc, id desc"

    user_id = fields.Many2one("res.users", required=True, ondelete="cascade", index=True)
    active = fields.Boolean(default=True, index=True)
    last_seen = fields.Datetime(index=True)

    endpoint = fields.Char(required=True, index=True)
    p256dh = fields.Char(string="p256dh", required=True)
    auth = fields.Char(string="auth", required=True)

    browser = fields.Char()
    user_agent = fields.Char()

    _sql_constraints = [
        ("endpoint_uniq", "unique(endpoint)", "This endpoint is already registered."),
    ]

    @api.model
    def _check_self_user(self, user_id):
        if not self.env.user.has_group("base.group_system") and self.env.user.id != user_id:
            raise AccessError(_("You can only manage your own subscriptions."))

    @api.model
    def register_from_browser(self, payload):
        if not payload:
            raise UserError(_("Empty payload"))

        user_id = self.env.user.id
        self._check_self_user(user_id)

        endpoint = (payload.get("endpoint") or "").strip()
        keys = payload.get("keys") or {}
        p256dh = (keys.get("p256dh") or "").strip()
        auth = (keys.get("auth") or "").strip()

        if not endpoint or not p256dh or not auth:
            raise UserError(_("Invalid subscription payload (missing endpoint/keys)."))

        vals = {
            "user_id": user_id,
            "endpoint": endpoint,
            "p256dh": p256dh,
            "auth": auth,
            "active": True,
            "last_seen": fields.Datetime.now(),
            "user_agent": payload.get("user_agent"),
            "browser": payload.get("browser"),
        }

        sub = self.search([("endpoint", "=", endpoint)], limit=1)
        if sub:
            if sub.user_id.id != user_id:
                sub.write({"active": False})
                sub = self.create(vals)
            else:
                sub.write(vals)
        else:
            sub = self.create(vals)

        return {"id": sub.id, "active": sub.active}

    @api.model
    def deactivate_current_browser(self, endpoint):
        user_id = self.env.user.id
        self._check_self_user(user_id)
        if not endpoint:
            return False
        sub = self.search([("user_id", "=", user_id), ("endpoint", "=", endpoint)], limit=1)
        if sub:
            sub.write({"active": False})
            return True
        return False

    @api.model
    def get_vapid_public_key(self):
        return self.env["ir.config_parameter"].sudo().get_param("web_push_notify.vapid_public_key") or ""
