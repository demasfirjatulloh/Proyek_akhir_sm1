import { Children, cloneElement, isValidElement, useEffect, useId, useRef } from "react";
import {
  orderStatusLabels,
  orderStatusTones,
} from "../utils/format";

// Single-modal policy: only one Modal should be open at a time. This counter
// is a development guard and documentation aid; the app must close the current
// modal before opening another. No stacking manager is implemented.
let activeModalCount = 0;

const paths = {
  store: (
    <>
      <circle cx="12" cy="5" r="3" />
      <path d="M4 10h16l-1.5 9h-13L4 10Z" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  tag: (
    <>
      <path d="M20 12l-8 8-8-8V4h8l8 8Z" />
      <circle cx="8.5" cy="8.5" r="1.5" />
    </>
  ),
  logout: (
    <>
      <path d="M10 17l5-5-5-5" />
      <path d="M15 12H3" />
      <path d="M15 4h4v16h-4" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  check: <path d="M20 6L9 17l-5-5" />,
  alert: (
    <>
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 3.9 2.5 17a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  refresh: (
    <>
      <path d="M21 12a9 9 0 1 1-2.6-6.3" />
      <path d="M21 3v6h-6" />
    </>
  ),
  cart: (
    <>
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="18" cy="20" r="1.5" />
      <path d="M2 3h2l2.2 10.2a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </>
  ),
  building: (
    <>
      <path d="M4 21V5h16v16" />
      <path d="M8 21v-5h8v5M8 9h.01M16 9h.01M8 12h.01M16 12h.01" />
    </>
  ),
  qr: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3ZM20 14h.01M14 20h.01M18 18h3v3h-3z" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
};

export function Icon({ name, size = 18, strokeWidth = 1.8, className = "" }) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.info}
    </svg>
  );
}

export function Spinner({ label = "Memuat..." }) {
  return (
    <span className="inline-loading">
      <span className="spinner" aria-hidden="true" />
      {label}
    </span>
  );
}

export function FullScreenSpinner({ label = "Memuat..." }) {
  return (
    <div className="full-screen">
      <span className="spinner spinner-lg" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

const alertTones = {
  info: "alert-info",
  success: "alert-success",
  error: "alert-error",
  warning: "alert-warning",
};

export function Alert({ tone = "info", title, children, onClose }) {
  return (
    <div
      className={`alert ${alertTones[tone] || alertTones.info}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon name={tone === "error" ? "alert" : "info"} size={18} />
      <div className="alert-content">
        {title && <strong>{title}</strong>}
        {children}
      </div>
      {onClose && (
        <button
          type="button"
          className="alert-close"
          onClick={onClose}
          aria-label="Tutup notifikasi"
        >
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  );
}

const badgeTones = {
  slate: "badge-slate",
  green: "badge-green",
  blue: "badge-blue",
  amber: "badge-amber",
  red: "badge-red",
  purple: "badge-purple",
};

export function Badge({ tone = "slate", children, className = "" }) {
  return (
    <span className={`badge ${badgeTones[tone] || badgeTones.slate} ${className}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  return (
    <Badge tone={orderStatusTones[status] || "slate"}>
      {orderStatusLabels[status] || status}
    </Badge>
  );
}

export function Card({ children, className = "" }) {
  return <section className={`card ${className}`}>{children}</section>;
}

const buttonVariants = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  ghost: "btn-ghost",
  danger: "btn-danger",
  warning: "btn-warning",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  loading = false,
  disabled = false,
  children,
  ...props
}) {
  return (
    <button
      className={`btn ${buttonVariants[variant] || buttonVariants.primary} ${
        size === "sm" ? "btn-sm" : ""
      } ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Field({ label, htmlFor, hint, error, children, className = "" }) {
  // The single control child receives the wiring so callers cannot forget it:
  // the label targets the control, the message is referenced through
  // aria-describedby, and an error also sets aria-invalid.
  const fallbackId = htmlFor || useId();
  const resolvedId =
    isValidElement(children) && Children.count(children) === 1 && children.props.id
      ? children.props.id
      : fallbackId;
  const hintId = `${resolvedId}-hint`;
  const errorId = `${resolvedId}-error`;

  const content =
    isValidElement(children) && Children.count(children) === 1
      ? cloneElement(children, {
          id: resolvedId,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": error ? errorId : hint ? hintId : undefined,
        })
      : children;

  return (
    <div className={`field ${className}`}>
      {label && <label htmlFor={resolvedId}>{label}</label>}
      {content}
      {error ? (
        <span className="field-error" id={errorId}>
          {error}
        </span>
      ) : (
        hint && <span className="hint" id={hintId}>{hint}</span>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);

  // Keep the latest callback without re-running the effect (and re-taking focus)
  // when the parent passes a new inline handler on every render.
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;

    if (activeModalCount > 0 && import.meta.env.DEV) {
      console.warn(
        "[Modal] Single-modal policy violated: another Modal is already open."
      );
    }
    activeModalCount += 1;

    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement;

    const getFocusable = () => {
      if (!dialog) return [];
      return Array.from(
        dialog.querySelectorAll(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
    };

    // Move focus to a real control inside the dialog, not just the container,
    // so Shift+Tab cannot leave through the container.
    const focusable = getFocusable();
    (focusable[0] || dialog)?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const items = getFocusable();
      if (items.length === 0) {
        event.preventDefault();
        dialog?.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside = dialog.contains(active);

      if (!inside || active === dialog) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }

      if (items.length === 1) {
        event.preventDefault();
        return;
      }

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      activeModalCount = Math.max(0, activeModalCount - 1);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`modal ${size === "wide" ? "modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : "Dialog"}
      >
        <div className="modal-header">
          <h2 id={title ? titleId : undefined}>{title}</h2>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Tutup dialog"
          >
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon = "receipt", title, children, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="toolbar">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, tone = "slate", icon = "grid" }) {
  return (
    <div className={`stat-card stat-${tone}`}>
      <div className="stat-icon">
        <Icon name={icon} size={20} />
      </div>
      <div className="stat-content">
        <span>{label}</span>
        <strong>{value}</strong>
        {hint && <small>{hint}</small>}
      </div>
    </div>
  );
}