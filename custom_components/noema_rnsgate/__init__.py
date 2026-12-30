"""NOEMA RNSGate integration for Home Assistant."""
from __future__ import annotations

import logging
from datetime import timedelta
from typing import Any

import aiohttp
import async_timeout

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import DOMAIN, SCAN_INTERVAL

_LOGGER = logging.getLogger(__name__)

PLATFORMS = ["sensor", "binary_sensor", "button"]


class CannotConnect(HomeAssistantError):
    """Error to indicate we cannot connect."""


class InvalidAuth(HomeAssistantError):
    """Error to indicate invalid or missing PIN."""


async def _login_with_pin(
    session: aiohttp.ClientSession, base_url: str, pin: str
) -> dict[str, str]:
    """Authenticate against /api/auth/login and return session cookies."""
    if not pin:
        raise InvalidAuth("PIN is required")
    async with session.post(
        f"{base_url}/api/auth/login",
        json={"pin": pin},
        timeout=aiohttp.ClientTimeout(total=8),
    ) as resp:
        if resp.status != 200:
            raise InvalidAuth(f"PIN login failed ({resp.status})")
        sess_cookie = resp.cookies.get("noema_sess")
        if sess_cookie and sess_cookie.value:
            return {"noema_sess": sess_cookie.value}
        for c in session.cookie_jar:
            if c.key == "noema_sess" and c.value:
                return {"noema_sess": c.value}
        raise InvalidAuth("No session cookie returned")


async def async_probe_and_login(
    host: str, port: int, pin: str = ""
) -> tuple[str, dict[str, str], dict[str, Any]]:
    """Detect HTTPS/HTTP, authenticate if needed, and return (base_url, cookies, system_json)."""
    connector = aiohttp.TCPConnector(ssl=False)
    last_err: Exception | None = None
    async with aiohttp.ClientSession(connector=connector) as session:
        for scheme in ("https", "http"):
            base_url = f"{scheme}://{host}:{port}"
            try:
                async with session.get(
                    f"{base_url}/api/system",
                    timeout=aiohttp.ClientTimeout(total=6),
                ) as resp:
                    if resp.status == 200:
                        return base_url, {}, await resp.json()
                    if resp.status == 401:
                        cookies = await _login_with_pin(session, base_url, pin)
                        async with session.get(
                            f"{base_url}/api/system",
                            cookies=cookies,
                            timeout=aiohttp.ClientTimeout(total=6),
                        ) as resp2:
                            if resp2.status == 200:
                                return base_url, cookies, await resp2.json()
                            raise InvalidAuth(f"Auth check failed ({resp2.status})")
                    last_err = CannotConnect(f"Unexpected HTTP {resp.status}")
            except InvalidAuth:
                raise
            except (aiohttp.ClientError, TimeoutError) as err:
                last_err = err
                continue
    raise CannotConnect(f"Cannot connect to {host}:{port}: {last_err}")


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up NOEMA RNSGate from a config entry."""
    host = entry.data["host"]
    port = entry.data.get("port", 8081)
    pin = entry.data.get("pin", "")

    coordinator = NOEMADataUpdateCoordinator(hass, host, port, pin)
    await coordinator.async_config_entry_first_refresh()

    hass.data.setdefault(DOMAIN, {})
    hass.data[DOMAIN][entry.entry_id] = coordinator

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a config entry."""
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unload_ok:
        hass.data[DOMAIN].pop(entry.entry_id)
    return unload_ok


class NOEMADataUpdateCoordinator(DataUpdateCoordinator):
    """Coordinator to fetch data from NOEMA RNSGate."""

    def __init__(self, hass: HomeAssistant, host: str, port: int, pin: str = "") -> None:
        """Initialize coordinator."""
        super().__init__(
            hass,
            _LOGGER,
            name=DOMAIN,
            update_interval=timedelta(seconds=SCAN_INTERVAL),
        )
        self._host = host
        self._port = port
        self._pin = pin
        self.base_url: str | None = None
        self._cookies: dict[str, str] = {}

    async def _ensure_session(self) -> None:
        """Resolve scheme (HTTPS/HTTP) and authenticate if required."""
        if self.base_url is None:
            self.base_url, self._cookies, _ = await async_probe_and_login(
                self._host, self._port, self._pin
            )

    async def _relogin(self) -> None:
        """Re-authenticate using stored PIN."""
        self.base_url, self._cookies, _ = await async_probe_and_login(
            self._host, self._port, self._pin
        )

    async def async_post(self, path: str, **kwargs) -> int:
        """Send an authenticated POST request to the gateway."""
        await self._ensure_session()
        connector = aiohttp.TCPConnector(ssl=False)
        async with aiohttp.ClientSession(connector=connector) as session:
            async with session.post(
                f"{self.base_url}{path}",
                cookies=self._cookies,
                **kwargs,
            ) as resp:
                if resp.status == 401 and self._pin:
                    await self._relogin()
                    async with session.post(
                        f"{self.base_url}{path}",
                        cookies=self._cookies,
                        **kwargs,
                    ) as resp2:
                        return resp2.status
                return resp.status

    async def _fetch_json(
        self, session: aiohttp.ClientSession, path: str
    ) -> dict[str, Any] | None:
        """GET JSON from path, auto-relogging in on 401."""
        async with session.get(
            f"{self.base_url}{path}", cookies=self._cookies
        ) as resp:
            if resp.status == 401 and self._pin:
                await self._relogin()
                async with session.get(
                    f"{self.base_url}{path}", cookies=self._cookies
                ) as resp2:
                    if resp2.status == 200:
                        return await resp2.json()
                    return None
            if resp.status == 200:
                return await resp.json()
            return None

    async def _async_update_data(self):
        """Fetch data from NOEMA RNSGate API."""
        try:
            async with async_timeout.timeout(15):
                await self._ensure_session()
                connector = aiohttp.TCPConnector(ssl=False)
                async with aiohttp.ClientSession(connector=connector) as session:
                    data: dict[str, Any] = {}
                    endpoints = (
                        ("system", "/api/system"),
                        ("services", "/api/services"),
                        ("lxmf", "/api/lxmf/stats"),
                        ("mqtt", "/api/mqtt/status"),
                        ("addresses", "/api/addresses"),
                        ("i2p", "/api/i2p/status"),
                        ("nomadnet", "/api/nomadnet/status"),
                        ("rnode_rf", "/api/rnode/rf_stats"),
                        ("nodes_debug", "/api/nodes/debug"),
                    )
                    for key, path in endpoints:
                        res = await self._fetch_json(session, path)
                        if res is not None:
                            data[key] = res
                    if not data:
                        raise UpdateFailed("Empty response from NOEMA RNSGate (check PIN)")
                    return data

        except InvalidAuth as err:
            raise UpdateFailed(f"Authentication failed: {err}") from err
        except (CannotConnect, aiohttp.ClientError) as err:
            self.base_url = None
            raise UpdateFailed(f"Cannot connect to NOEMA RNSGate: {err}") from err
        except Exception as err:
            raise UpdateFailed(f"Error communicating with NOEMA RNSGate: {err}") from err
