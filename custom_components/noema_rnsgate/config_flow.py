"""Config flow for NOEMA RNSGate integration."""
from __future__ import annotations

import voluptuous as vol

from homeassistant import config_entries

from . import CannotConnect, InvalidAuth, async_probe_and_login
from .const import DEFAULT_PORT, DOMAIN

DATA_SCHEMA = vol.Schema({
    vol.Required("host"): str,
    vol.Optional("port", default=DEFAULT_PORT): int,
    vol.Optional("pin", default=""): str,
    vol.Optional("name", default="NOEMA RNSGate"): str,
})


class NOEMAConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Handle a config flow for NOEMA RNSGate."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        """Handle the initial step."""
        errors = {}

        if user_input is not None:
            try:
                await async_probe_and_login(
                    user_input["host"],
                    user_input.get("port", DEFAULT_PORT),
                    user_input.get("pin", ""),
                )
                return self.async_create_entry(
                    title=user_input.get("name", "NOEMA RNSGate"),
                    data=user_input,
                )
            except InvalidAuth:
                errors["base"] = "invalid_auth"
            except CannotConnect:
                errors["base"] = "cannot_connect"
            except Exception:
                errors["base"] = "cannot_connect"

        return self.async_show_form(
            step_id="user",
            data_schema=DATA_SCHEMA,
            errors=errors,
        )
