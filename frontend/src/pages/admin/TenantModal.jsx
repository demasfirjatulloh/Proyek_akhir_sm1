import { useEffect, useState } from "react";
import api, { getErrorMessage } from "../../api/client";
import { Button, Field, Modal } from "../../components/ui";

export function TenantModal({ open, mode, tenant, onClose, onSaved }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!open) return;

    setSaving(false);
    setFieldError("");
    setFormError("");

    if (mode === "edit" && tenant) {
      setName(tenant.name || "");
      setDescription(tenant.description || "");
      setIsActive(Boolean(tenant.is_active));
    } else {
      setName("");
      setDescription("");
      setIsActive(true);
    }
  }, [open, mode, tenant]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFieldError("");
    setFormError("");

    if (!name.trim()) {
      setFieldError("Nama tenant wajib diisi.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
      };

      if (mode === "edit") {
        await api.patch(`/v1/tenants/${tenant.id}/`, {
          ...payload,
          is_active: isActive,
        });
      } else {
        await api.post("/v1/tenants/", payload);
      }

      onSaved();
      onClose();
    } catch (err) {
      setFormError(getErrorMessage(err, "Gagal menyimpan tenant."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      title={mode === "edit" ? "Edit tenant" : "Tambah tenant"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="tenant-form" loading={saving}>
            Simpan
          </Button>
        </>
      }
    >
      <form id="tenant-form" className="form" onSubmit={handleSubmit}>
        <Field label="Nama tenant" htmlFor="tenant-name" error={fieldError}>
          <input
            id="tenant-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            required
          />
        </Field>

        <Field label="Deskripsi" htmlFor="tenant-description">
          <textarea
            id="tenant-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={500}
          />
        </Field>

        {mode === "edit" && (
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
            />
            <span>Tenant aktif</span>
          </label>
        )}

        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}
      </form>
    </Modal>
  );
}