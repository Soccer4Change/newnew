// Checks that the owners' own wording survived the redesign word for word
// (team bios, roles, About text, fact lines, grant descriptions) and the team order.
// Run from the repo root:  node tests/check_copy.js
const fs = require('fs');
const path = require('path');

// The wording may live on either page.
const html = ['index.html', 'about.html'].map(f => fs.existsSync(path.join(__dirname, '..', f)) ? fs.readFileSync(path.join(__dirname, '..', f), 'utf8') : '').join(' ');
// Compare visible text: drop tags, decode the few entities used, squash whitespace.
const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&rsquo;|&#39;/g, "'").replace(/\s+/g, ' ');

const REQUIRED = [
  "Soccer For Change is a 501(c)(3) nonprofit founded by high school students Vedanth Rao and Adel Dekhani to encourage the development of soccer in youth, along with all the positive benefits the sport promotes. We believe we can not only boost skills, but build important values such as confidence, teamwork, and leadership — and provide mentors who can guide students through soccer and their futures.",
  "We provide accessible coaching through free programs. Our high school coaching staff has experience going through the young player pathway and knows what it takes to thrive as an elite soccer player. Your child will learn the skills they need to advance as a young player and build confidence, all while gaining a newfound passion for the sport.",
  "All donations are tax-deductible. EIN: 99-0417811",
  "Supported by the City of Bellevue, Thunderbird Foundation & Google Ad Grants.",
  "Coaches are current HS athletes who know the youth player journey firsthand.",
  "No fees, no barriers. Every camp is completely free for all participants.",
  "Liam has 9 years of club soccer experience, ranging from rec to premier. He is passionate about making the sport more inclusive and impacting the community. He handles all donations and grants.",
  "Drew has 11 years of soccer experience and is a current player for Eastside FC ECRL. He enjoys building relationships with his players and creating a fun, yet productive environment. Drew is an outreach director, managing community relations, as well as a head coach.",
  "Annatje captures the energy and passion of our campers through photography and video. She plays for the Interlake Girls Soccer Varsity team.",
  "Atharva has 13 years of competitive soccer experience with over 10 years at the premier level. He manages the software side of the organization and helps plan and lead camps, focusing on supportive coaching and impactful drills.",
  "Vedanth has 6 years of premier soccer experience, 2 years of select experience, and is a current player at Interlake High School. He has an ever-growing passion for the sport and loves sharing his skills with others.",
  "Adel is a high schooler with a passion for fitness and over 3 years of teaching experience with Bellevue Ski School. He has extensive experience working with kids and understands how to create environments where skills flourish.",
  "Co-owner, Director of Operations & Fundraising",
  "Co-owner, Outreach Lead & Head Coach",
  "Media Lead",
  "Co-owner, Director of Operations, Software and Outreach & Head Coach",
  "Co-Founder",
  "Supporting community soccer coaching programs.",
  "Helping expand equal-access soccer opportunities.",
  "Advertising support to expand our nonprofit mission."
];
const TEAM_ORDER = ['Liam Ko', 'Drew Peach', 'Annatje Van Der Bogert', 'Atharva Patil', 'Vedanth Rao', 'Adel Dekhani'];

const failures = REQUIRED.filter(s => !text.includes(s)).map(s => 'missing original text: "' + s.slice(0, 70) + '..."');
const teamText = text.slice(text.indexOf('Meet the team'));  // team order is checked on the homepage  // names also appear in the About text
const positions = TEAM_ORDER.map(n => teamText.indexOf(n + ' '));
if (positions.some(p => p < 0) || positions.some((p, i) => i && p < positions[i - 1])) failures.push('team order is not ' + TEAM_ORDER.join(', '));
if (failures.length) { console.log('FAIL\n- ' + failures.join('\n- ')); process.exit(1); }
console.log('PASS: original copy and team order kept (' + REQUIRED.length + ' passages)');
