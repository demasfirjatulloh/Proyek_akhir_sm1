import { useMemo } from "react";
import { formatRupiah } from "../utils/format";
import { Badge, Button } from "./ui";

function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createRandom(seed) {
  let state = seed;
  return function random() {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function createQrGrid(value) {
  const size = 21;
  const grid = Array.from({ length: size }, () => Array(size).fill(false));
  const random = createRandom(hashString(value));

  const reserved = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (startRow, startCol) => {
    for (let row = -1; row <= 7; row += 1) {
      for (let col = -1; col <= 7; col += 1) {
        const absoluteRow = startRow + row;
        const absoluteCol = startCol + col;
        if (
          absoluteRow < 0 ||
          absoluteRow >= size ||
          absoluteCol < 0 ||
          absoluteCol >= size
        ) {
          continue;
        }

        const ring = Math.max(Math.abs(row), Math.abs(col));
        reserved[absoluteRow][absoluteCol] = true;

        if (ring === 3 || ring === 1) {
          grid[absoluteRow][absoluteCol] = true;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (reserved[row][col]) continue;

      if (row === 6 || col === 6) {
        grid[row][col] = true;
        continue;
      }

      grid[row][col] = random() > 0.52;
    }
  }

  return grid;
}

function FakeQrCode({ value, className = "" }) {
  const grid = useMemo(() => createQrGrid(value), [value]);

  return (
    <svg
      className={`fake-qr ${className}`}
      viewBox="0 0 21 21"
      role="img"
      aria-label="QRIS simulasi"
    >
      <rect x="0" y="0" width="21" height="21" fill="#ffffff" />
      {grid.flatMap((row, rowIndex) =>
        row.map((isDark, columnIndex) =>
          isDark ? (
            <rect
              key={`${rowIndex}-${columnIndex}`}
              x={columnIndex}
              y={rowIndex}
              width="1"
              height="1"
            />
          ) : null
        )
      )}
    </svg>
  );
}

export function QRISSimulation({
  order,
  onConfirm,
  confirming = false,
  error = "",
}) {
  const total = formatRupiah(order?.total_amount);

  return (
    <div className="qris-panel">
      <div className="qris-head">
        <Badge tone="blue">QRIS SIMULASI</Badge>
        <span className="muted">Bukan pembayaran nyata</span>
      </div>

      <p className="qris-copy">
        Gunakan aplikasi QRIS pilihan Anda atau konfirmasi langsung untuk
        menyelesaikan pembayaran simulasi ini.
      </p>

      <div className="qris-code">
        <FakeQrCode value={`${order.order_number}-${order.id}`} />
      </div>

      <div className="qris-summary">
        <div>
          <span>Order</span>
          <strong>{order.order_number}</strong>
        </div>
        <div>
          <span>Tenant</span>
          <strong>{order.tenant_name}</strong>
        </div>
        <div>
          <span>Total</span>
          <strong>{total}</strong>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <Button
        className="btn-block"
        onClick={onConfirm}
        loading={confirming}
        disabled={confirming}
      >
        {confirming ? "Mengonfirmasi..." : "Konfirmasi Pembayaran QRIS"}
      </Button>

      <p className="fine-print">
        Simulasi demo: tidak ada uang yang ditransfer dan tidak ada gateway
        pembayaran nyata.
      </p>
    </div>
  );
}