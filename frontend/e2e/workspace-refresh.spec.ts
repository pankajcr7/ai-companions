import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Agent, Appearance, Snapshot } from "../src/lib/types";

const slug = "fixture-studio";
const workspaceId = "fixture-workspace";
const base = `/w/${slug}`;
const t = "2026-12-13T10:00:00Z";
const agent = (name: string, role: string, look: Omit<Appearance,"style">, isHead = false): Agent => ({
  id: name.toLowerCase(), name, role, kind: "ai", isHead, departmentId: "studio", managerId: isHead ? null : "nova",
  workingStyle: "", status: "active", connectionId: "fixture-ai", model: "fixture-model",
  appearance: {style: "robot", ...look},
});
const agents = [
  agent("Nova", "Head agent", {color:"#a6ff00", head:"round", eyes:"visor", accessory:"antenna"}, true),
  agent("Sana", "Full-stack developer", {color:"#71717a", head:"tall", eyes:"visor", accessory:"none"}),
  agent("Lina", "UI/UX designer", {color:"#a1a1aa", head:"round", eyes:"wide", accessory:"cap"}),
  agent("Kofi", "Backend developer", {color:"#52525b", head:"round", eyes:"visor", accessory:"antenna"}),
  agent("Rhea", "Engineering manager", {color:"#3f3f46", head:"square", eyes:"visor", accessory:"headset"}),
  agent("Custom", "Writer", {color:"#695c40", head:"square", eyes:"wide", accessory:"antenna"}),
];

async function mockWorkspace(page: Page, overrides: Partial<Snapshot> = {}) {
  const snapshot: Snapshot = {
    workspace: {id:workspaceId, name:"Fixture Studio", slug, qualityChecks:true},
    role:"owner", departments:[{id:"studio",name:"Studio",sortOrder:0}], agents,
    layout:{ zones:[], desks:{} }, preferences:{theme:"light",reducedMotion:false,calmMode:false},
    connections:[{id:"fixture-ai",kind:"openai",label:"Fixture AI",hint:"",status:"connected"}],
    ...overrides,
  };
  const projects = [{id:"demo-project",name:"Demo bakery",fileCount:0,totalBytes:0,updatedAt:t}];
  let messages: {id:string;role:"user"|"assistant";content:string;status:string;createdAt:string}[] = [];
  await page.route("**/api/**", async (route) => {
    const req = route.request(), path = new URL(req.url()).pathname;
    switch (path) {
      case `/api/workspaces/by-slug/${slug}`: return route.fulfill({json:snapshot});
      case `/api/workspaces/${workspaceId}/conversations`: return route.fulfill({json:{conversations:[{id:"thread",title:"First project",updatedAt:t}]}});
      case `/api/workspaces/${workspaceId}/conversations/thread`: return route.fulfill({json:{messages}});
      case `/api/workspaces/${workspaceId}/conversations/thread/messages`: {
        expect(req.method()).toBe("POST");
        const data = req.postDataJSON() as { message:string; project:{kind:string} };
        expect(data).toMatchObject({ message:"Build a landing page for my bakery", project:{kind:"none"} });
        messages = [
          {id:"prompt",role:"user",content:data.message,status:"complete",createdAt:t},
          {id:"reply",role:"assistant",content:"Let's plan the bakery website.",status:"complete",createdAt:t},
        ];
        return route.fulfill({contentType:"text/event-stream",body:"event: delta\ndata: {\"text\":\"Let's plan the bakery website.\"}\n\nevent: done\ndata: {}\n\n"});
      }
      case `/api/workspaces/${workspaceId}/projects`: return route.fulfill({json:{projects}});
      case `/api/workspaces/${workspaceId}/goals`: return route.fulfill({json:{goals:[]}});
      default: return route.fulfill({status:404,json:{}});
    }
  });
}

function composerEdge(composer: Locator) {
  return composer.evaluate(el => {
    const css = getComputedStyle(el, "::before");
    const comet = el.querySelector(".cc-comet")!;
    const motion = getComputedStyle(comet);
    const head = getComputedStyle(comet.lastElementChild!);
    return {
      animation:motion.animationName, duration:motion.animationDuration, head:head.strokeDashoffset, cometOpacity:motion.opacity,
      opacity:css.opacity, color:css.backgroundImage, mask:css.maskComposite, inset:css.top,
      thickness:css.paddingTop, focused:el.matches(":focus-within"),
    };
  });
}

async function verifyCometLap(composer: Locator) {
  const lap = await composer.evaluate(el => {
    const comet = el.querySelector(".cc-comet")!;
    const head = comet.lastElementChild as SVGRectElement;
    const animation = comet.getAnimations()[0];
    const perimeter = head.getTotalLength();
    const {x,y,width,height} = head.getBBox();
    const previousTime = animation.currentTime;
    animation.pause();
    const points = Array.from({length:80}, (_, i) => {
      animation.currentTime = i * 45;
      const style = getComputedStyle(head);
      const distance = Number.parseFloat(style.strokeDasharray) - Number.parseFloat(style.strokeDashoffset.replace(/^calc\(/, ""));
      const point = head.getPointAtLength(perimeter * distance / 1000);
      return {distance,x:point.x,y:point.y};
    });
    animation.currentTime = previousTime;
    animation.play();
    return { points, x, y, width, height };
  });
  expect(lap.width).toBeGreaterThan(220);
  expect(lap.height).toBeGreaterThan(75);
  for (const [i, point] of lap.points.entries()) expect(point.distance).toBeCloseTo(i * 12.5, 1);
  // Each midpoint is visited in clockwise order, with real travel down both short sides.
  const sides = [
    lap.points.findIndex(p => Math.abs(p.y - lap.y) < .5 && Math.abs(p.x - lap.x - lap.width / 2) < lap.width / 8),
    lap.points.findIndex(p => Math.abs(p.x - lap.x - lap.width) < .5 && Math.abs(p.y - lap.y - lap.height / 2) < lap.height / 4),
    lap.points.findIndex(p => Math.abs(p.y - lap.y - lap.height) < .5 && Math.abs(p.x - lap.x - lap.width / 2) < lap.width / 8),
    lap.points.findIndex(p => Math.abs(p.x - lap.x) < .5 && Math.abs(p.y - lap.y - lap.height / 2) < lap.height / 4),
  ];
  expect(sides[0]).toBeGreaterThan(0);
  for (let i = 1; i < sides.length; ++i) expect(sides[i]).toBeGreaterThan(sides[i-1]);
}

async function captureCometFrames(page: Page, composer: Locator, size: string) {
  const animations = composer.locator(".cc-comet");
  for (const [suffix, time] of [["first",640],["second",2440]] as const) {
    await animations.evaluate((el, at) => {
      const animation = el.getAnimations()[0];
      animation.pause();
      animation.currentTime = at;
    }, time);
    await page.screenshot({path:`/tmp/ac-comet-${size}-${suffix}.png`,animations:"allow"});
  }
  await animations.evaluate(el => el.getAnimations()[0].play());
}

test("workspace welcome uses real roster portraits and the chat still sends a prompt", async ({ page }) => {
  await mockWorkspace(page);
  await page.setViewportSize({width:1440,height:950});
  await page.goto(base);
  const chat = page.getByRole("region",{name:"Chat with Nova"});
  await expect(chat.getByRole("heading",{name:"What would you like to create?"})).toBeVisible();
  await expect(chat.locator(".workspace-cast image")).toHaveCount(5);
  await expect(chat.locator(".chat-header-avatar image")).toHaveAttribute("href","/hero-companions/nova.webp");
  await expect(chat.locator(".workspace-cast-branch")).toBeVisible();
  await expect(page.getByRole("navigation",{name:"App"}).getByRole("link",{name:"Chat",exact:true})).toHaveAttribute("aria-current","page");
  await expect(chat.locator(".workspace-cast")).toHaveCSS("opacity","1");
  if (process.env.WORKSPACE_SHOTS === "1") await page.screenshot({path:"/tmp/ac-workspace-home.png"});
  await chat.getByRole("button",{name:"Build a website"}).click();
  const input = chat.getByRole("textbox",{name:"Message Nova"});
  await expect(input).toHaveValue("Build a landing page for my bakery");
  await input.press("Enter");
  await expect(chat.getByText("Let's plan the bakery website.")).toBeVisible();
  await expect(chat.getByText("You",{exact:true})).toBeVisible();
  await expect(chat.getByRole("button",{name:"Copy message"})).toBeVisible();
  await expect(chat.locator(".ct-author-avatar image")).toHaveAttribute("href","/hero-companions/nova.webp");
  await expect(chat.locator(".workspace-cast")).toHaveCount(0);
});

test("the redesigned Team directory searches teammates and keeps the Office view", async ({ page }) => {
  await mockWorkspace(page);
  await page.goto(base + "/team");
  await expect(page.getByRole("heading",{name:"Your team",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Cards",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("heading",{name:"Team directory"})).toBeVisible();
  const search=page.getByRole("textbox",{name:"Search teammates"});
  await search.fill("developer");
  await expect(page.getByRole("article")).toHaveCount(2);
  await search.fill("nothing matches");
  await expect(page.getByText("No teammates match those filters.")).toBeVisible();
  await page.getByRole("button",{name:"Reset filters"}).click();
  await page.getByLabel("Filter by department").selectOption("lead");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article",{name:"Nova",exact:true}).getByRole("link",{name:"Chat with Nova"})).toHaveAttribute("href",base + "/team/nova");
  await page.getByLabel("Filter by department").selectOption("");
  const lina=page.getByRole("article",{name:"Lina",exact:true});
  await expect(lina.locator("image")).toHaveAttribute("href","/hero-companions/lina.webp");
  const custom=page.getByRole("article",{name:"Custom",exact:true});
  await expect(custom.locator("svg.companion-avatar")).toHaveCount(1);
  await expect(custom.locator("image")).toHaveAttribute("href",/\/hero-companions\/(nova|lina|kofi|rhea|sana)\.webp$/);
  await page.getByRole("button",{name:"Office",exact:true}).click();
  await expect(page.getByRole("group",{name:/^Team office\./})).toBeVisible();
  await page.getByRole("button",{name:"Cards",exact:true}).click();
  if (process.env.WORKSPACE_SHOTS === "1") await page.screenshot({path:"/tmp/ac-workspace-team.png"});
  const nav=page.getByRole("navigation",{name:"App"});
  await nav.getByRole("link",{name:"Projects"}).click();
  await expect(page.getByRole("heading",{name:"Ideas, brought to life."})).toBeVisible();
  await expect(page.getByRole("link",{name:"Demo bakery",exact:true})).toBeVisible();
  await nav.getByRole("link",{name:"Mobile App"}).click();
  await expect(page.getByRole("heading",{name:"Mobile App",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Design it"})).toBeVisible();
  await page.getByRole("link",{name:"Settings",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Settings",exact:true})).toBeVisible();
});

test("mobile chat keeps the composer and accessible navigation, and a head-only roster stays head-only", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  await mockWorkspace(page,{agents:[agents[0]],preferences:{theme:"dark",reducedMotion:true,calmMode:false}});
  await page.goto(base);
  await expect(page.getByRole("heading",{name:"What would you like to create?"})).toBeVisible();
  await expect(page.locator(".workspace-cast-puppet")).toHaveCount(1);
  await expect(page.getByRole("textbox",{name:"Message Nova"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  if(process.env.WORKSPACE_SHOTS==="1") await page.screenshot({path:"/tmp/ac-workspace-mobile.png"});
  await page.getByRole("button",{name:"Open navigation"}).click();
  await expect(page.getByRole("dialog",{name:"Workspace navigation"})).toBeVisible();
  await page.getByRole("link",{name:"Team",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your team",exact:true})).toBeVisible();
  await expect(page.getByRole("dialog",{name:"Workspace navigation"})).toHaveCount(0);
  await expect(page.getByRole("textbox",{name:"Search teammates"})).toBeVisible();
  await expect(page.getByRole("article",{name:"Nova",exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  if (process.env.WORKSPACE_SHOTS === "1") await page.screenshot({path:"/tmp/ac-workspace-team-mobile.png"});
});

test("the empty and unfocused composer already has a moving colored edge and a separate focus outline", async ({ page }) => {
  await page.setViewportSize({width:1440,height:950});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await mockWorkspace(page);
  await page.goto(base);
  const chat = page.getByRole("region",{name:"Chat with Nova"});
  const input = chat.getByRole("textbox",{name:"Message Nova"});
  const composer = chat.locator(".cc-composer");
  await expect(input).toHaveValue("");
  await expect(composer).toHaveAttribute("data-working","false");
  await expect(composer).toHaveCSS("outline-style","none");
  const edge = () => composerEdge(composer);
  await expect.poll(edge).toMatchObject({
    animation:"cc-trace", duration:"3.6s", cometOpacity:"1", opacity:"1", inset:"-2px", thickness:"2.5px", focused:false,
    color:expect.stringMatching(/linear-gradient/), mask:expect.stringContaining("exclude"),
  });
  const idle = await edge();
  await expect.poll(async () => (await edge()).head).not.toBe(idle.head);
  await verifyCometLap(composer);
  if (process.env.WORKSPACE_SHOTS === "1") {
    await expect(chat.locator(".chat-starter-section")).toHaveCSS("opacity","1");
    await captureCometFrames(page, composer, "desktop");
  }

  await input.focus();
  await expect(composer).toHaveCSS("outline-style","solid");
  await expect(composer).toHaveCSS("outline-offset","4px");
  await input.fill("A draft");
  await expect.poll(edge).toMatchObject({animation:"cc-trace",duration:idle.duration,cometOpacity:"1",opacity:"1",thickness:idle.thickness,focused:true});
  await input.blur();
  await expect.poll(edge).toMatchObject({animation:"cc-trace",cometOpacity:"1",opacity:"1",focused:false});
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect.poll(edge).toMatchObject({animation:"none",opacity:"1",cometOpacity:"0",color:idle.color});
});

test("composer keeps the colored edge when sending is unavailable and workspace motion is off", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await mockWorkspace(page,{connections:[],preferences:{theme:"dark",reducedMotion:true,calmMode:false}});
  await page.goto(base);
  await expect(page.getByRole("textbox",{name:"Message Nova"})).toBeDisabled();
  const composer = page.locator(".cc-composer");
  await expect(composer).toHaveAttribute("data-disabled","true");
  await expect.poll(() => composerEdge(composer)).toMatchObject({
    animation:"none", opacity:"1", cometOpacity:"0", focused:false,
    color:expect.stringMatching(/linear-gradient/),
  });
  if (process.env.WORKSPACE_SHOTS === "1") await page.screenshot({path:"/tmp/ac-composer-idle-dark-390.png"});
});

test("composer attaches a file, keeps project selection, and keeps the colored edge while working", async ({ page }) => {
  await page.setViewportSize({width:320,height:740});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await mockWorkspace(page);
  let uploaded = false;
  await page.route(`**/api/workspaces/${workspaceId}/attachments`, (route) => {
    expect(route.request().method()).toBe("POST");
    uploaded = true;
    return route.fulfill({json:{id:"attachment-fixture"}});
  });
  let sent = false;
  let releaseResponse!: () => void;
  const holdResponse = new Promise<void>(resolve => { releaseResponse = resolve; });
  await page.route(`**/api/workspaces/${workspaceId}/conversations/thread/messages`, async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({
      message:"Please check the attached file.",
      attachmentIds:["attachment-fixture"],
      project:{kind:"existing",id:"demo-project"},
    });
    sent = true;
    await holdResponse;
    return route.fulfill({contentType:"text/event-stream",body:"event: done\ndata: {}\n\n"});
  });
  await page.goto(base);
  const chat = page.getByRole("region",{name:"Chat with Nova"});
  const input = chat.getByRole("textbox",{name:"Message Nova"});
  const composer = chat.locator(".cc-composer");
  const edge = () => composerEdge(composer);
  await expect(input).toHaveValue("");
  await expect.poll(edge).toMatchObject({animation:"cc-trace",cometOpacity:"1",opacity:"1",duration:"3.6s",focused:false});
  await verifyCometLap(composer);
  if (process.env.WORKSPACE_SHOTS === "1") {
    await expect(chat.locator(".chat-starter-section")).toHaveCSS("opacity","1");
    await captureCometFrames(page, composer, "mobile");
  }
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect.poll(edge).toMatchObject({animation:"none",cometOpacity:"0",opacity:"1",color:expect.stringMatching(/linear-gradient/)});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await expect(chat.getByRole("button",{name:"Add files"}).getByText("Attach files")).toBeVisible();
  const [picker] = await Promise.all([
    page.waitForEvent("filechooser"),
    chat.getByRole("button",{name:"Add files"}).click(),
  ]);
  await picker.setFiles({name:"brief.txt",mimeType:"text/plain",buffer:Buffer.from("Fixture notes")});
  await expect.poll(()=>uploaded).toBe(true);
  await expect(chat.getByRole("list",{name:"Attachments"}).getByText("brief.txt")).toBeVisible();
  await chat.getByLabel("Working on").selectOption("demo-project");
  await expect(composer.locator(".cc-project-label")).toHaveText("Demo bakery");
  await input.fill("Please check the attached file.");
  if(process.env.WORKSPACE_SHOTS==="1") await composer.screenshot({path:"/tmp/ac-new-composer-mobile.png"});
  await page.emulateMedia({reducedMotion:"no-preference"});
  try {
    await chat.getByRole("button",{name:"Send",exact:true}).click();
    await expect.poll(()=>sent).toBe(true);
    await expect(composer).toHaveAttribute("data-working","true");
    await expect(chat.getByText("Nova is thinking",{exact:true})).toBeVisible();
    await expect.poll(edge).toMatchObject({animation:"cc-trace",cometOpacity:"1",opacity:"1",duration:"3.6s"});
    if (process.env.WORKSPACE_SHOTS === "1") await composer.screenshot({path:"/tmp/ac-lit-composer-mobile.png", animations:"allow"});
    await page.emulateMedia({reducedMotion:"reduce"});
    await expect.poll(edge).toMatchObject({animation:"none",cometOpacity:"0",opacity:"1",color:expect.stringMatching(/linear-gradient/)});
  } finally {
    releaseResponse();
  }
  await expect(composer).toHaveAttribute("data-working","false");
  await expect.poll(edge).toMatchObject({animation:"none",cometOpacity:"0",opacity:"1"});
});

test("an ongoing chat lets you read older messages and jump back to the latest", async ({ page }) => {
  await page.setViewportSize({width:760,height:780});
  await mockWorkspace(page);
  await page.route(`**/api/workspaces/${workspaceId}/conversations/thread`, (route) => route.fulfill({json:{
    messages:Array.from({length:24}, (_,i)=>({
      id:`message-${i}`, role:i % 2 ? "assistant" : "user", content:`Message ${i+1}: Bakery site notes for our studio.`, status:"complete", createdAt:t,
    })),
  }}));
  await page.goto(base);
  const log=page.getByRole("log",{name:"Chat with Nova"});
  await expect(log.getByText("Message 24: Bakery site notes for our studio.")).toBeInViewport();
  await log.evaluate(el => { el.scrollTop = 0; });
  await expect(log.getByText("Message 1: Bakery site notes for our studio.")).toBeInViewport();
  await page.getByRole("button",{name:"Jump to latest"}).click();
  await expect(log.getByText("Message 24: Bakery site notes for our studio.")).toBeInViewport();
  await expect(page.getByRole("button",{name:"Jump to latest"})).toHaveCount(0);
});

test("a chat image opens in the studio viewer and can still be saved to a project", async ({ page }) => {
  await page.setViewportSize({width:320,height:740});
  await mockWorkspace(page);
  const imageUrl="/hero-companions/nova.webp";
  await page.route(`**/api/workspaces/${workspaceId}/conversations/thread`, route => route.fulfill({json:{
    messages:[{
      id:"reply-with-image",role:"assistant",content:"Here’s the team artwork.",status:"complete",createdAt:t,
      attachments:[{id:"fixture-media",kind:"image",name:"team-art.webp",mime:"image/webp",size:65024,pages:null,scanned:false,url:imageUrl,viewUrl:imageUrl}],
    }],
  }}));
  await page.route(`**/api/workspaces/${workspaceId}/attachments/fixture-media/save`, route => {
    expect(route.request().postDataJSON()).toEqual({projectId:"demo-project"});
    return route.fulfill({json:{path:"attachments/team-art.webp"}});
  });
  await page.goto(base);
  const thumb=page.getByRole("button",{name:"team-art.webp",exact:true});
  await thumb.click();
  const viewer=page.getByRole("dialog",{name:"team-art.webp",exact:true});
  await expect(viewer.getByRole("heading",{name:"team-art.webp"})).toBeVisible();
  await expect(viewer.getByRole("link",{name:"Download"})).toHaveAttribute("download","team-art.webp");
  await expect.poll(()=>viewer.getByRole("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(100);
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(thumb).toBeFocused();
  await page.getByRole("button",{name:"Save to project"}).click();
  const save=page.getByRole("dialog",{name:"Save team-art.webp to a project"});
  await save.getByRole("button",{name:"Save",exact:true}).click();
  await expect(save.getByRole("status")).toHaveText("Saved as attachments/team-art.webp");
});

test("the standalone team task presents the summary, progress, and next steps", async ({ page }) => {
  await page.setViewportSize({width:360,height:780});
  await mockWorkspace(page);
  await page.route(`**/api/workspaces/${workspaceId}/goals/local-task`, route => route.fulfill({json:{goal:{
    id:"local-task",text:"Build the bakery website",status:"done",projectId:null,parent:null,newProject:true,projectName:"Demo bakery",
    summary:"The new homepage is ready to review.",error:null,inputTokens:0,outputTokens:0,createdAt:t,working:[],edits:[],
    tasks:[{id:"draft",position:0,agentId:"lina",agentName:"Lina",title:"Design the bakery homepage",instructions:"Make the homepage",deliverable:"Homepage",criteria:[],dependsOn:[],status:"done",result:"Completed the homepage.",startedAt:t,finishedAt:t,filesRead:[],error:null,errorCode:null,verdict:null,verdictNote:null,rating:null,ratingReason:null,inputTokens:0,outputTokens:0}],
  }}}));
  await page.route(`**/api/workspaces/${workspaceId}/goals/local-task/chat`, route => route.fulfill({json:{messages:[]}}));
  await page.goto(base + "/goals/local-task");
  const panel=page.getByRole("complementary",{name:"Team task"});
  await expect(panel.getByRole("heading",{name:"Build the bakery website"})).toBeVisible();
  await expect(panel.getByText("1 of 1 tasks complete",{exact:true})).toBeVisible();
  await expect(panel.getByText("Your work is ready.",{exact:true})).toBeVisible();
  await expect(panel.getByText("The new homepage is ready to review.",{exact:true})).toBeVisible();
  await expect(panel.getByRole("heading",{name:"Companion tasks",exact:true})).toBeVisible();
  await expect(panel.getByRole("textbox",{name:"Ask Nova about this goal"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
  await panel.getByRole("button",{name:"Back to chat"}).click();
  await expect(page.getByRole("heading",{name:"What would you like to create?"})).toBeVisible();
});
