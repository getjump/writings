import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { fromHtml } from "hast-util-from-html";
import matrices from "../data/confusion-matrices.json";

type Node = { type: string; tagName?: string; value?: string; properties?: Record<string, unknown>; children?: Node[] };

const modules = import.meta.glob<{ default: Parameters<AstroContainer["renderToString"]>[0] }>(
  "../components/{charts,huntrole}/*.astro",
);
const skipped = new Set(["style", "script", "svg"]);

function all(node: Node, match: (node: Node) => boolean): Node[] {
  return (node.children ?? []).flatMap((child) => (match(child) ? [child] : all(child, match)));
}

const hasClass = (name: string) => (node: Node) =>
  Array.isArray(node.properties?.className) && node.properties.className.includes(name);
const hasTag = (name: string) => (node: Node) => node.tagName === name;

function text(node: Node): string {
  const read = (current: Node): string => {
    if (current.type === "text") return current.value ?? "";
    if (skipped.has(current.tagName ?? "")) return "";
    return (current.children ?? []).map(read).join("");
  };
  return read(node).replace(/\s+/g, " ").trim();
}

const texts = (node: Node, name: string) => all(node, hasClass(name)).map(text);
const list = (items: string[]) => items.map((item) => `- ${item}`).join("\n");

function table(rows: string[][]) {
  const line = (cells: string[]) => `| ${cells.map((cell) => cell.replace(/\|/g, "\\|")).join(" | ")} |`;
  return [line(rows[0]), line(rows[0].map(() => "---")), ...rows.slice(1).map(line)].join("\n");
}

const htmlTables = (figure: Node) =>
  all(figure, hasTag("table")).map((node) =>
    table(all(node, hasTag("tr")).map((row) => all(row, (cell) => ["th", "td"].includes(cell.tagName ?? "")).map(text))),
  );

const bins = (figure: Node, param: string) =>
  all(figure, (node) => node.properties?.dataParam === param && node.properties.dataCount !== undefined).map(({ properties }) => [
    `${properties!.dataMin} to ${properties!.dataMax}`,
    String(properties!.dataCount),
  ]);

const content: Record<string, { title?: string; blocks: (figure: Node) => string[] }> = {
  KillChain: {
    blocks: (figure) => {
      const names = texts(figure, "kc__name");
      const places = texts(figure, "kc__where");
      return all(figure, hasClass("kc__detail")).map((step, index) =>
        [`${index + 1}. **${names[index]}** (${places[index]}). ${texts(step, "kc__text")[0]}`, ...texts(step, "kc__fact").map((fact) => `   - ${fact}`)].join("\n"),
      );
    },
  },
  ScriptSplit: {
    blocks: (figure) => [list(all(figure, hasClass("ss__label")).map((label) => `\`${texts(label, "ss__field")[0]}\`: ${texts(label, "ss__role")[0]}`))],
  },
  MarkerDecoder: {
    blocks: (figure) => [
      `Example: \`${texts(figure, "md__addr")[0]}\` points to \`${texts(figure, "md__ip")[0]}\`, ${texts(figure, "md__ports")[0]}. ${texts(figure, "md__facts")[0]}`,
      list(texts(figure, "md__cap")),
    ],
  },
  RotationTimeline: {
    blocks: (figure) => [
      ...htmlTables(figure),
      table([
        ["Date, 2026", "Event", "Details"],
        ...all(figure, hasClass("rt__ev")).map(({ properties }) => {
          const [event, details, date] = String(properties!.dataTip).split("|");
          return [date, event, details];
        }),
      ]),
    ],
  },
  Heartbeat: {
    blocks: (figure) => [
      list(all(figure, hasClass("hb__tile")).map((tile) => `${texts(tile, "hb__num")[0]}: ${texts(tile, "hb__what")[0]}`)),
      list(all(figure, hasClass("hb__dial")).map((dial) => `${texts(dial, "hb__dialtitle")[0]}: ${texts(dial, "hb__dialline")[0]}`)),
      `Longest silence: ${texts(figure, "hb__lane").map((lane, index) => `${lane} ${texts(figure, "hb__max")[index]}`).join(", ")}.`,
    ],
  },
  MoneyFlow: { blocks: htmlTables },
  HomeMap: {
    blocks: (figure) =>
      all(figure, hasClass("hm__col")).flatMap((column) => [
        `**${texts(column, "hm__name")[0]}** (${texts(column, "hm__by")[0]})`,
        list(all(column, hasClass("hm__row")).map((row) => `\`${texts(row, "hm__what")[0]}\`: ${texts(row, "hm__note")[0]}`)),
        texts(column, "hm__foot")[0],
      ]),
  },
  ErrorBreakdown: {
    title: "Classification errors by type",
    blocks: (figure) => [
      table([
        ["Actual", "Predicted", "Errors", "Share"],
        ...all(figure, (node) => node.properties?.dataFrom !== undefined).map(({ properties }) => [
          String(properties!.dataFrom),
          String(properties!.dataTo),
          String(properties!.dataCount),
          `${properties!.dataPct}%`,
        ]),
      ]),
    ],
  },
  IrtDistributions: {
    title: "Distributions of the IRT parameters",
    blocks: (figure) => [
      table([["Contributor strictness (theta)", "Contributors"], ...bins(figure, "theta")]),
      `Contributor strictness: ${texts(figure, "theta-mean-label")[0].replace("=", " ")}.`,
      table([["Game x GPU difficulty (d)", "Pairs"], ...bins(figure, "diff")]),
      `Game x GPU difficulty: ${texts(figure, "diff-mean-label")[0].replace("=", " ")}.`,
    ],
  },
  ConfusionMatrices: {
    title: "Confusion matrices",
    blocks: (figure) => all(figure, hasClass("cm-panel")).flatMap((panel) => {
      const { counts, pcts } = matrices[panel.properties?.dataMatrix as "report" | "game"];
      return [
        `${texts(panel, "cm-title")[0]}, rows are actual labels, columns are predicted labels:`,
        table([["Actual", ...matrices.labels], ...counts.map((row, i) => [matrices.labels[i], ...row.map((count, j) => `${count} (${pcts[i][j]}%)`)])]),
      ];
    }),
  },
  CumulativeProgress: {
    title: "F1 after each step of the pipeline",
    blocks: (figure) => {
      const label = String(all(figure, hasTag("svg"))[0].properties?.ariaLabel);
      return [list(label.replace(/^.*?F1 by phase\. /, "").replace(/\.$/, "").split("; "))];
    },
  },
};

export async function figureMarkdown(name: string, attributes: string) {
  const entry = Object.entries(modules).find(([path]) => path.endsWith(`/${name}.astro`));
  const definition = content[name];
  if (!entry || !definition) throw new Error(`No Markdown version for <${name}>`);

  const props = Object.fromEntries(
    [...attributes.matchAll(/(\w+)=(?:"([^"]*)"|\{([^}]*)\})/g)].map(([, key, string, expression]) => [
      key,
      string ?? JSON.parse(expression),
    ]),
  );
  const container = await AstroContainer.create();
  const figure = fromHtml(await container.renderToString((await entry[1]()).default, { props }), { fragment: true }) as Node;
  const title = definition.title ?? texts(figure, "hr-fig__title")[0];
  const blocks = definition.blocks(figure);
  if (!title || blocks.length === 0 || blocks.some((block) => !block || block.includes("undefined"))) {
    throw new Error(`The markup of <${name}> changed: update src/lib/figures.ts`);
  }
  return [`**Figure: ${title}**`, ...blocks, ...texts(figure, "hr-fig__caption").map((caption) => `*${caption}*`)].join("\n\n");
}
