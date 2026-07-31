const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
let pendingRequests = 0;
const activityListeners = new Set();

const updateActivity = (change) => {
  pendingRequests = Math.max(0, pendingRequests + change);
  activityListeners.forEach((listener) => listener(pendingRequests));
};

export function subscribeApiActivity(listener) {
  activityListeners.add(listener);
  listener(pendingRequests);
  return () => activityListeners.delete(listener);
}

export async function api(path, options = {}) {
  const token = localStorage.getItem("eventsphere_token");
  updateActivity(1);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      },
      body: options.body && typeof options.body !== "string" ? JSON.stringify(options.body) : options.body
    });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message || "Something went wrong");
      error.status = response.status;
      error.details = data.errors || [];
      throw error;
    }
    return data;
  } finally {
    updateActivity(-1);
  }
}

export async function downloadApi(path, fallbackName = "eventsphere-report.csv") {
  const token = localStorage.getItem("eventsphere_token");
  updateActivity(1);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || "Report download failed");
    }
    const disposition = response.headers.get("Content-Disposition") || "";
    const filename = disposition.match(/filename="([^"]+)"/i)?.[1] || fallbackName;
    const url = URL.createObjectURL(await response.blob());
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return { message: "Analytics report downloaded" };
  } finally {
    updateActivity(-1);
  }
}

export { API_URL };
