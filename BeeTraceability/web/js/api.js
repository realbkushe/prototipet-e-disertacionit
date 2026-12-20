export async function api(path, data) {
  const response = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      "X-Bee-Account": sessionStorage.btAddress || "",
      Authorization: "Bearer " + (sessionStorage.getItem(accessKey()) || "")
    },
    body: JSON.stringify(data)
  });
  const v = await response.json();
  if (!response.ok) throw Error(v.error);
  return v;
}
export function accessKey() {
  return "btToken:" + (sessionStorage.btAddress || "").toLowerCase();
}
