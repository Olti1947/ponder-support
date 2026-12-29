# Ponder privacy policy

Last updated: 29 December 2026

This policy covers the Ponder extension for Visual Studio Code. Ponder is made by Olt Bajrami ("I"). Questions about privacy: [ponderdev.app@gmail.com](mailto:ponderdev.app@gmail.com).

## In short

- Ponder has no server, no accounts, no advertising and no usage statistics. **I don't receive your code, your answers or your results.**
- To ask questions, Ponder sends some of your code from your computer directly to **the AI provider you choose**.
- Your results stay on your computer, and you can delete them at any time.

## What Ponder sends to your AI provider

**Automatically, in the background.** While Ponder is on and a model is set up, it may send a request when you pause after changing code. It contains:
- the file you are working on: all of it up to 300 lines, otherwise about 150 lines around your change;
- what you changed since Ponder's last question, up to 400 lines, **including lines you deleted**. This can be from other parts of the file;
- the file's path inside your project, and its language;
- Ponder's earlier questions in this session;
- the level you chose, the level your answers show, topics you find easy or hard, and your learning goal if you set one.

**When you do something:**
- **Asking for a question, or accepting one:** the same as above. If you ask about a whole file, all of it is sent up to 1,000 lines, otherwise about 150 lines. If you select lines in a file over 300 lines, about 150 lines around them are sent.
- **Sending an answer:** your answer, the question, the conversation about it, and the lines it is about with 20 lines above and below.
- **"Summarize in words" on the progress page:** your totals, levels and patterns. No code.
- **Pressing Start for GitHub Copilot:** a short, fixed test message. No code.

Ponder tells the provider which model to use. If you use an API key, it is sent to that key's provider to sign in. Like any internet service, the provider also sees your IP address and technical details such as your operating system.

**Your code is not anonymised.** If it contains names, email addresses or other personal data, these are sent too.

### What is never sent

- `.env*` files and anything in a folder called `secrets`;
- files that Git ignores, when Git is installed and turned on in VS Code;
- files you exclude with the setting `ponder.excludeGlobs`;
- files longer than 10,000 lines;
- anything while Ponder is off.

Ponder doesn't search your code for passwords or keys. If they are written in another file, they can be sent, even if you deleted them a moment ago.

## Who receives it, and what they do with it

Only the provider you choose receives your data. You use your own account there, so its terms and privacy policy apply. This is what the providers said when this policy was last updated; check their pages for the current rules.

| Provider | Training on your data | How long it is kept | Where |
|---|---|---|---|
| **GitHub Copilot** (GitHub / Microsoft) | On individual plans, including the free plan, **yes, unless you turn it off** in your [Copilot settings](https://github.com/settings/copilot/features) ([details](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies)). Not on Business and Enterprise plans. | See the [GitHub privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) | US company; may process data in other countries |
| **Anthropic** (Claude API) | [Not by default](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training) | [Normally up to 30 days](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data), with exceptions such as misuse | US company; may process data in other countries |
| **OpenAI** (API) | [Not by default](https://developers.openai.com/api/docs/guides/your-data) | Normally up to 30 days, with exceptions such as misuse | US company; may process data in other countries |
| **Google** (Gemini API) | **Depends on your plan and country:** [the terms](https://ai.google.dev/gemini-api/terms) allow it for the unpaid service, but not for paid services or in the EEA, Switzerland and the UK | For a limited time; see the terms | US company; may process data in any country where Google has facilities |
| **DeepSeek** | Its [privacy policy](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html) allows use for training. It doesn't clearly say what applies to API use | No fixed period given | China |
| **Your own endpoint** | Depends on the service at the address you enter | Depends on the service | Depends on the service. With a local model, your code stays on your computer |

With **Automatic**, Ponder uses GitHub Copilot if it is available, otherwise the first provider you saved a key for (Anthropic, OpenAI, Gemini, DeepSeek), and then your own endpoint. The status bar tooltip always shows which one is in use.

## What Ponder stores on your computer

- **Results:** for each question, its topic in a few words, type, language and week, whether you were right, and how many hints and answers it took. Not your code, your answer or the question itself.
- **Your ratings (👍 / 👎), your level and your learning goal.**
- **API keys,** in your system's keychain through VS Code. Never in the settings.
- **A log file** with technical events. It includes file names, but not your code, answers or questions.

This stays on your computer. Ponder doesn't sync or upload it. The level, topics and goal are used in requests to your provider, as described above.

**To delete it:** run **Ponder: Reset profile** for your results, ratings and level, clear your learning goal in the side panel, and run **Ponder: Clear API key** for each key. Do this before you uninstall Ponder, because VS Code may keep an extension's data.

For data your AI provider holds, contact that provider.

## Links

Ponder can suggest links to documentation, or a DuckDuckGo search, for a topic. They open in your browser only when you click them. A link contains the topic and the programming language, not your code.

## The website

[ponderdev.app](https://ponderdev.app) uses no cookies, tracking or usage statistics. The example question works in your browser, and your choice isn't sent anywhere. GitHub hosts the page and sees your IP address when you visit; its [privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) applies.

## If you contact me

If you send an email or open an issue on GitHub, I receive what you write and your address or username. I use it only to answer you and improve Ponder, and I delete emails when they are no longer needed. You can ask me to delete them earlier. GitHub issues are public.

Microsoft runs the Visual Studio Marketplace and gives me download numbers and public reviews. Microsoft's [privacy statement](https://privacy.microsoft.com/privacystatement) applies there.

## Children

Ponder isn't aimed at children under 13. You must be old enough to have your own account with the AI provider you choose. Ask a parent or guardian if the provider requires their consent.

## Your rights

Depending on where you live, you may have the right to see, correct or delete personal data about you, or to complain to a data protection authority. I only hold what you send me directly; write to [ponderdev.app@gmail.com](mailto:ponderdev.app@gmail.com).

## Changes

If this policy changes, the new version is published here with a new date, and important changes are listed in the [changelog](CHANGELOG.md).
