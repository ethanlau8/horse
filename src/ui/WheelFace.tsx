import { useLayoutEffect, useRef } from "react";

type Entry = Readonly<{ id: string; label: string; weight: number }>;
const turn = 2 * Math.PI;
const colors = [
  ["#427cae", "#325983", "#6898bd"],
  ["#b7504e", "#893739", "#d87867"],
  ["#64884c", "#476536", "#8ba568"],
  ["#b6793e", "#885126", "#d4a562"],
  ["#45897e", "#37665f", "#77a99a"],
  ["#805f92", "#62406f", "#a083ac"],
  ["#bd734e", "#8b4e36", "#d39873"],
  ["#587393", "#415672", "#8099af"],
] as const;

type Point = readonly [number, number];
const point = (radius: number, angle: number): Point => [
  radius * Math.cos(angle),
  radius * Math.sin(angle),
];

function paint(
  context: CanvasRenderingContext2D,
  entries: readonly Entry[],
  stop: number,
  revealedId?: string,
) {
  function polygon(points: readonly Point[], fill: string) {
    context.beginPath();
    points.forEach(([x, y], index) =>
      index ? context.lineTo(x, y) : context.moveTo(x, y),
    );
    context.closePath();
    context.fillStyle = fill;
    context.fill();
  }

  function disk(radius: number, fill: string) {
    context.beginPath();
    context.arc(0, 0, radius, 0, turn);
    context.fillStyle = fill;
    context.fill();
  }

  context.clearRect(0, 0, 700, 700);
  context.save();
  context.translate(350, 350);
  disk(342, "#745441");
  for (let i = 0; i < 32; i++) {
    const start = (i * turn) / 32;
    const end = ((i + 1) * turn) / 32;
    const trim = i < 16 ? ["#b6504b", "#d77a66"] : ["#4f83ac", "#77a6c7"];
    polygon(
      [point(338, start), point(338, end), point(316, end), point(316, start)],
      trim[i % 2],
    );
  }
  disk(311, "#253940");

  const positive = entries.filter(({ weight }) => weight > 0);
  const total = positive.reduce((sum, entry) => sum + entry.weight, 0);
  let start = -Math.PI / 2;
  positive.forEach((entry, index) => {
    const span = (entry.weight / total) * turn;
    const end = start + span;
    const middle = start + span / 2;
    const [fill, shade, light] = colors[index % colors.length];
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, 306, start, end);
    context.closePath();
    context.fillStyle = fill;
    context.fill();
    if (span > 0.12) {
      polygon([[0, 0], point(305, start), point(305, start + span / 4)], light);
      polygon([[0, 0], point(305, end - span / 3), point(305, end)], shade);
    }
    if (entry.id === revealedId) {
      context.beginPath();
      context.arc(0, 0, 301, start, end);
      context.strokeStyle = "#fff0b0";
      context.lineWidth = 8;
      context.stroke();
    }
    if (positive.length <= 20 && span >= 0.14) {
      context.save();
      context.rotate(middle);
      context.translate(199, 0);
      if (Math.cos(middle + stop) < 0) context.rotate(Math.PI);
      context.font = `900 ${positive.length > 12 ? 21 : 27}px system-ui`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.lineWidth = 5;
      context.lineJoin = "round";
      context.strokeStyle = "#1b252b";
      context.strokeText(entry.label, 0, 0, 181);
      context.fillStyle = "#fff2d5";
      context.fillText(entry.label, 0, 0, 181);
      context.restore();
    }
    start = end;
  });

  disk(66, "#543a2d");
  disk(59, "#d9ad73");
  polygon(
    [
      [-39, -28],
      [0, -43],
      [39, -28],
      [34, 17],
      [0, 44],
      [-34, 17],
    ],
    "#344a50",
  );
  polygon(
    [
      [0, -43],
      [39, -28],
      [34, 17],
      [0, 44],
    ],
    "#263840",
  );
  context.font = "900 46px system-ui";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#ffebbb";
  context.fillText("H", 0, 1);
  context.restore();
}

export function WheelFace({
  entries,
  stop,
  revealedId,
}: {
  entries: readonly Entry[];
  stop: number;
  revealedId?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (context) paint(context, entries, stop, revealedId);
  }, [entries, stop, revealedId]);
  return <canvas ref={canvas} width={700} height={700} />;
}
