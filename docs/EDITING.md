# Editing guide

All the text is in `content/`, and the images are in `images/`. You don't need to change any code to update them.

## See your changes

1. The first time only, install [Node.js 24](https://nodejs.org) and run `npm ci`.
2. Run `npm run dev` and open the address it prints, usually http://localhost:4321.

The page refreshes each time you save a file. Press **Ctrl + C** in the terminal to stop. If something in a content file is wrong, the terminal names the file and what to fix. The usual cause is spacing: lines in the same list must start at the same position.

## Publish your changes

```sh
npm test
git add .
git commit -m "Describe what changed"
git push
```

GitHub builds and publishes the site in about two minutes. The **Actions** tab shows progress. If a check fails, the live site stays as it was.

The repository is public, so anyone can read the files in it. `.gitignore` leaves out originals, previews, private notes and unused photos. If you stop using a photo in `images/`, add it to that list before you push.

## Photos

Every photo goes through the same two steps:

1. Drop it into the matching folder in `photo-inbox/`: `homepage`, `profile`, `projects`, `certificates` or `events`. This folder stays on your computer, so create it if you're working from a fresh copy.
2. Run `npm run photos`.

This makes a smaller copy in `images/`, removes hidden details such as location, and prints the lines to paste. iPhone photos (HEIC) and PDFs work too. Your original isn't changed.

| To change | Edit this file | What to write |
|---|---|---|
| Your headshot | `content/site.yaml` | `profilePhoto: headshot.jpg` |
| Homepage slideshow | `content/homepage.yaml` | Paste the printed lines. The order in the file is the order on screen. |
| A project's screenshots | `content/projects.yaml` | `images: [first.jpg, second.jpg]`. The first one shows on the homepage. |
| A certificate | `content/certifications.yaml` | `image: certificate.jpg` |

To replace a photo, add the new one and change the file name in the content file. The current square headshot uses `profilePhotoZoom: 1` in `content/site.yaml`. Increase it gradually to bring your face closer. To remove a photo, delete its entry.

**If a photo is cropped badly:** change its `focus` numbers, which are left-right % and top-bottom %. `focus` is for phones and `focusWide` is for laptops. `tallZoom` zooms in on phones. For example, `focus: 30% 50%` keeps the left side in view.

The slideshow alternates between two photos. The ocean appears first for eight seconds, followed by the marina for five. You can change the order, timing and framing in `content/homepage.yaml`.

## Projects

Open `content/projects.yaml`, copy a whole project block, paste it where you want it to appear, and change the text. Give it a new `id`. A new `category` adds its own filter button. Projects with an illustrated cover sit two to a row on laptops and tablets. A project with a real screenshot gets a full row.

The homepage shows four lines for each project: `question`, `contribution`, `decision` and `evidence`. Keep each one to a sentence. Everything else appears in the case study, which has its own address, such as `/#project-eduflow`.

Only add links that work. A project with no links shows no buttons.

A project needs either a screenshot in `images` or an illustrated cover. The words on a cover come from `cover` in `content/projects.yaml`. The drawings are in `src/components/figures/`, and `src/components/ProjectCover.astro` matches each one to its project. If you add a screenshot to a project that has a cover, the screenshot is shown instead.

To show a demo video, put the file in `public/videos/` and add `video: demo.mp4` to the project. Keep it under about 20 MB.

## Skills and logos

Add a skill to the right group in `content/skills.yaml`. The "Used in" line is worked out from the tools listed in `projects.yaml`, `research.yaml` and `experience.yaml`.

- `icon` takes a name from https://icon-sets.iconify.design, such as `logos:python`, or `local:name` for a file in `src/icons/`.
- `note` replaces the "Used in" line for a skill you haven't used in finished work yet. Microsoft Azure has one because it's expected work in an upcoming internship. After you've used it, delete the note and add Azure to `tools` in the matching job or project.
- Tools that appear only in a case study get their logo from `src/lib/tools.ts`.

## Certificates

Copy the block in `content/certifications.yaml` and change the text. Paste the Coursera or Credly link after `verifyUrl:` to show a Verify button. Two or more certificates become a gallery.

## Events

Add events to `content/events.yaml` using the example at the top of that file, and delete the `[]` line. The section and its menu link appear once there are three.

## Other text

| To change | File |
|---|---|
| About text, titles, availability, email, links, metrics | `content/site.yaml` |
| Jobs | `content/experience.yaml` |
| Resume timeline | `content/timeline.yaml` |
| Degrees | `content/education.yaml` |
| Paper, MRM-Bench and other research | `content/research.yaml` |
| Skills | `content/skills.yaml` |

The paper's co-authors are acknowledged but not named. When everyone has agreed to be listed, add all the names in order to `authors` in `content/research.yaml`, delete the `otherAuthors` line, and update the résumé PDF.

When your paper's status changes, update the four lines from `status` to `copyAnswer` in `content/research.yaml`, and the matching line in `content/timeline.yaml`.

**Ask Dushyant** searches the same content files as the website. The upcoming role on the homepage and in the suggested questions comes from the first entry with `incoming: true` in `content/experience.yaml`. Its bullet points describe the expected responsibilities in the job posting. After you begin the role, update the flag, dates and description, then revise the related fact in `content/site.yaml` and the entry in `content/timeline.yaml`. List only the tools you actually used.

The four metrics under About use `link` in `content/site.yaml` to open a project, or to scroll to a role or to MRM-Bench. The MRM-Bench example in `src/components/ReviewExample.astro` illustrates the logic with a fictional loan and uses no benchmark data. It has its own address, `/#review-example`. The three MRM-Bench study counts come from `figures` in `content/research.yaml`.

## Your resume

Replace `public/Dushyant-Pratap-Singh-Resume.pdf` with a new copy that has **no phone number**, using the same file name. `npm run check` stops with a message if it finds a number.

## Contact form

The email options work without an account on a form service. For an optional form that submits directly from the website, follow these steps.

1. Create a free form at https://formspree.io with your email address.
2. Paste its address into `content/site.yaml`, for example `contactFormUrl: https://formspree.io/f/abcdwxyz`.
3. Once the site is live, send yourself a test message.
