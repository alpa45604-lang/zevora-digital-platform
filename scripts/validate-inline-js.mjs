import fs from "node:fs";

for (const file of ["public/index.html", "public/admin.html"]) {
  const html = fs.readFileSync(file, "utf8");
  const blocks = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])
    .filter((source) => source.trim());
  if (!blocks.length) throw new Error(\`No inline scripts found in \${file}\`);
  blocks.forEach((source, index) => {
    try { new Function(source); }
    catch (error) { throw new Error(\`\${file} inline script \${index + 1}: \${error.message}\`); }
  });
  console.log(\`Validated \${blocks.length} inline script(s) in \${file}\`);
}
