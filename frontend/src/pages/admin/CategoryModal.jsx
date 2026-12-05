import { useEffect, useState } from "react";
import api, { getErrorMessage } from "../../api/client";
import { Button, Field, Modal } from "../../components/ui";

export function CategoryModal({ open, mode, category, onClose, onSaved }) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    setSaving(false);
    setError("");
    setName(category?.name || "");
  }, [open, mode, category]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Nama kategori wajib diisi.");
      return;
    }

    setSaving(true);

    try {
      const payload = { name: name.trim() };

      if (mode === "edit") {
        await api.patch(`/v1/categories/${category.id}/`, payload);
      } else {
        await api.post("/v1/categories/", payload);
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Gagal menyimpan kategori."));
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
      title={mode === "edit" ? "Edit kategori" : "Tambah kategori"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="category-form" loading={saving}>
            Simpan
          </Button>
        </>
      }
    >
      <form id="category-form" className="form" onSubmit={handleSubmit}>
        <Field label="Nama kategori" htmlFor="category-name">
          <input
            id="category-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            required
          />
        </Field>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}