export async function api(method, data) {
  const response = await fetch("/api/" + method, {
    method: data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (sessionStorage.token || "")
    },
    body: JSON.stringify(data)
  });
  const value = await response.json();
  if (!response.ok) throw Error([value.error, value.txId].filter(Boolean).join(" · "));
  if (value.valid === false)
    throw Error("Transaksion i pavlefshëm · " + value.txId + " · " + value.code);
  return value;
}
