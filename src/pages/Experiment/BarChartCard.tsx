import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const BAR = "#1F4FD1";
const INK = "#12161C";
const MUTED = "#4A5361";
const GRID = "#EEF0F3";

export type BarDatum = { name: string; value: number };

function MethodTick({ x, y, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const name = payload?.value ?? "";
  const split = name.lastIndexOf("-");
  const lines = name.startsWith("ML-KEM-") ? [name.slice(0, split), name.slice(split + 1)] : [name];
  return (
    <text x={x} y={y} textAnchor="middle" fill={MUTED} fontSize={11}>
      {lines.map((line, i) => (
        <tspan key={line} x={x} dy={i === 0 ? 12 : 13}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

function plain(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: value < 10 ? 2 : 0 });
}

export default function BarChartCard({
  title,
  note,
  unit,
  data,
  format,
}: {
  title: string;
  note: string;
  unit: string;
  data: BarDatum[];
  format: (value: number) => string;
}) {
  return (
    <figure className="card chart-card">
      <figcaption>
        <strong>{title}</strong>
        <span className="hint"> {note}</span>
      </figcaption>
      <div className="chart-box">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 24, right: 8, bottom: 0, left: 12 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="name"
              interval={0}
              height={36}
              tickLine={false}
              axisLine={{ stroke: GRID }}
              tick={<MethodTick />}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={56}
              tick={{ fill: MUTED, fontSize: 12 }}
              tickFormatter={(value: number) => plain(value)}
              label={{ value: unit, angle: -90, position: "insideLeft", fill: MUTED, fontSize: 12, style: { textAnchor: "middle" } }}
            />
            <Tooltip
              cursor={{ fill: "rgba(31, 79, 209, 0.06)" }}
              formatter={(value) => [format(Number(value)), title]}
            />
            <Bar dataKey="value" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
              <LabelList
                dataKey="value"
                position="top"
                fill={INK}
                fontSize={12}
                formatter={(value) => plain(Number(value))}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="visually-hidden">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.name}>
              <th scope="row">{d.name}</th>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
