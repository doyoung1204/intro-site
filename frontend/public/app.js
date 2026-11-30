// 백엔드(Spring Boot)의 /api/profile 에서 데이터를 받아 화면을 채웁니다.
// 텍스트는 모두 textContent 로 넣어서 HTML이 실행되지 않도록 합니다.

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function render(p) {
  document.title = `${p.name} | 자기소개`;
  $("name").textContent = p.name;
  $("tagline").textContent = p.tagline;
  $("about").textContent = p.about;
  $("values").textContent = p.values;
  $("footer-name").textContent = p.name;

  for (const link of p.links ?? []) {
    const a = el("a", null, link.label);
    a.href = link.url;
    if (link.url.startsWith("http")) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    $("links").append(a);
  }

  for (const skill of p.skills ?? []) {
    $("skills").append(el("li", null, skill));
  }

  for (const exp of p.experiences ?? []) {
    const li = el("li");
    li.append(el("span", "when", exp.period), el("strong", null, exp.title), el("p", null, exp.description));
    $("experiences").append(li);
  }

  for (const proj of p.projects ?? []) {
    const card = el("article", "card");
    card.append(el("h3", null, proj.title), el("p", null, proj.description));
    if (proj.url) {
      const a = el("a", null, "자세히 보기 →");
      a.href = proj.url;
      a.target = "_blank";
      a.rel = "noopener";
      card.append(a);
    }
    $("projects").append(card);
  }
}

async function main() {
  $("year").textContent = new Date().getFullYear();
  try {
    const res = await fetch("/api/profile");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    render(await res.json());
    $("status").remove();
  } catch (err) {
    $("status").textContent = `프로필을 불러오지 못했습니다 (${err.message}). 백엔드가 실행 중인지 확인하세요.`;
    $("status").classList.add("error");
  }
}

main();
