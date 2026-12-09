const API_BASE = "https://emhrl.onrender.com";

const form = document.getElementById("message-form");
const statusBox = document.getElementById("contact-status");
const submitBtn = document.getElementById("msg-submit-btn");

function setStatus(text, isError = false) {
  if (!statusBox) return;
  statusBox.textContent = text;
  statusBox.style.color = isError ? "#fca5a5" : "#86efac";
}

if (form) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const payload = {
      name: document.getElementById("msg-name")?.value.trim() || "",
      email: document.getElementById("msg-email")?.value.trim() || "",
      phone: document.getElementById("msg-phone")?.value.trim() || null,
      subject: document.getElementById("msg-subject")?.value.trim() || "",
      message: document.getElementById("msg-body")?.value.trim() || "",
    };

    if (!payload.name || !payload.email || !payload.subject || !payload.message) {
      setStatus("Please fill in your name, email, subject, and message.", true);
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending...";
    }
    setStatus("Sending your message...");

    try {
      const res = await fetch(`${API_BASE}/api/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = Array.isArray(data.detail)
          ? data.detail.map((d) => d.msg).join(", ")
          : data.detail || `HTTP ${res.status}`;
        throw new Error(detail);
      }
      form.reset();
      setStatus("Message sent! It has been saved and is visible in the admin inbox.");
    } catch (err) {
      setStatus(`Failed to send message: ${err.message}`, true);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Send Message";
      }
    }
  });
}
