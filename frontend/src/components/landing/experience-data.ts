export const missions = [
  { slug:"website", name:"Build a website", brief:"Build a website for my architecture studio", output:"Launch-ready site", files:["style-guide.md","index.html","qa-report.md"], crew:["Lina","Sana","Mei"], icon:"↗" },
  { slug:"mobile", name:"Design an app", brief:"Design a hiking app with trail maps", output:"Mobile app concept", files:["identity.md","screens/","checks.md"], crew:["Lina","Sana","Mei"], icon:"▣" },
  { slug:"campaign", name:"Plan a campaign", brief:"Write a week of Instagram posts for my bakery", output:"Campaign content pack", files:["calendar.md","posts.md","review.md"], crew:["Rhea","Tomás","Mei"], icon:"✦" },
  { slug:"fix", name:"Fix an existing app", brief:"Fix the slow checkout in my online store", output:"Proposed checkout fix", files:["findings.md","cart.tsx","qa-report.md"], crew:["Kofi","Sana","Mei"], icon:"⌘" },
  { slug:"deck", name:"Make a pitch deck", brief:"Make a pitch deck for my startup", output:"Pitch deck draft", files:["research.md","deck.html","review.md"], crew:["Rhea","Lina","Mei"], icon:"◫" },
] as const;

export const crew = [
  {id:"nova", name:"Nova", role:"Team lead", note:"Turns a goal into a brief, assigns work, and checks the results."},
  {id:"rhea", name:"Rhea", role:"Engineering manager", note:"Breaks projects into milestones and maps what needs to happen first."},
  {id:"sana", name:"Sana", role:"Frontend developer", note:"Builds the screens and interactions people use."},
  {id:"kofi", name:"Kofi", role:"Backend developer", note:"Works on the services, data and logic behind the interface."},
  {id:"mei", name:"Mei", role:"QA engineer", note:"Checks how the result behaves and reports what still needs fixing."},
  {id:"lina", name:"Lina", role:"UI designer", note:"Turns the brief into layouts, visual direction and interface details."},
  {id:"tomas", name:"Tomás", role:"Scriptwriter", note:"Writes scripts, copy and the words that make a project make sense."},
] as const;
