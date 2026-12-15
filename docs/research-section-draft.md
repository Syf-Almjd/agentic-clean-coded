# Research Section Draft — Human-Centred Orchestration in a Serious Game for Cybersecurity

## 1. Motivation and Background

Modern cybersecurity defence sits between two extremes: purely manual analysis, which is slow and error-prone under time pressure, and fully automated response, which can act quickly but risks removing human judgment and situational understanding. In human factors research, Parasuraman, Sheridan, and Wickens (2000) proposed a foundational model of human–automation interaction spanning four information-processing stages—information acquisition, information analysis, decision and action selection, and action implementation—and ten levels of automation from fully manual control (Level 1) to full autonomy (Level 10). Their framework highlights a central trade-off: higher automation can reduce workload, yet taking the human out of the decision loop can degrade situational awareness and skill retention.

Recent empirical studies in enterprise Security Operations Centers (SOCs) suggest that AI assistance can substantially improve analyst performance. An observational study of live SOC operations using a generative AI assistant (arXiv:2411.03116, 2024) reported a 30.13% reduction in security incident mean time to resolution three months after adoption compared with a control group, though its observational design cannot establish strict causality. More recently, a randomized controlled trial of a phishing triage AI agent (arXiv:2511.13860, 2025) involving 167 analysts found up to 6.5 times more true positives per analyst minute and a 77% improvement in verdict accuracy relative to unassisted analysts, while noting that the study was vendor-affiliated. Together, these findings motivate studying *human-centred orchestration*—where AI supports analysis and feedback while the human retains decision authority—in an educational cybersecurity setting.

## 2. Research Question and Hypotheses

This study investigates the following research question:

> *Does human-centred orchestration, where an AI coach and a human share the work, make people more productive and accurate at cybersecurity tasks than fully manual work or fully automated work?*

We test two hypotheses within a controlled browser-based serious game (*Red vs Blue Friends*):

- **H1 (Productivity and Accuracy):** Participants in the human + AI coach condition will identify and fix more weaknesses per minute, with fewer wrong or harmful fixes, than participants in the fully manual condition.
- **H2 (Orchestration and Understanding):** Participants in the human + AI coach condition will achieve defence accuracy comparable to the fully automated condition, while demonstrating stronger post-round understanding (measured by explaining a fix and quiz gain) because they remain the decision-makers.

## 3. Experimental Design and Measures

We conduct a between-subjects experiment with Master's Computer Science students (target 4–8 participants per condition, `N = 12–24`), randomly assigned to one of three versions of the same attack-and-defend round:
- **Condition A (Manual):** No AI assistance; the participant selects all defence actions manually.
- **Condition B (Automated):** An automated AI agent selects and executes the defence actions while the participant observes the action log and reviews the post-raid report.
- **Condition C (Human + AI Coach):** The participant makes all defence decisions; an always-available AI Helper explains terms and suggests options without acting for the player, and a strict-but-fair AI Coach ("the boss") intervenes only when the participant makes a mistake or suffers a breach.

All three conditions share the same briefing, 6-minute defence time limit, 100-credit budget, company IT scenario, scripted mid-round advisory event, and identical user interface. Although Agent-to-UI (A2UI) personalisation is part of the broader game design, it is disabled during the study so interface differences do not confound the experimental comparison.

We log behavioural telemetry automatically—weaknesses correctly fixed per minute and count of wrong or harmful fixes—and collect a 10-item cybersecurity quiz before and after play, one open-ended question asking participants to explain a chosen fix (scored blindly on a 0–2 rubric), and a short 7-point Likert questionnaire on perceived workload, control, and trust. Because group sizes are small, results are analysed using descriptive statistics (medians and interquartile ranges) alongside exploratory non-parametric Mann-Whitney U comparisons.

## 4. Limitations

Several limitations must be stated clearly. First, the sample is small and drawn from a single university class; therefore, any observed differences provide an early exploratory indication rather than statistical proof. Second, participants are Computer Science students playing a simplified simulation rather than professional SOC analysts handling live enterprise incidents. Third, the AI helper and coach are rule-based prototypes designed for experimental consistency rather than production AI systems. Consequently, findings may not transfer directly to real-world security operations teams, though they offer useful design evidence for educational serious games and human-centred AI orchestration.

## References

- Parasuraman, R., Sheridan, T. B., & Wickens, C. D. (2000). A model for types and levels of human interaction with automation. *IEEE Transactions on Systems, Man, and Cybernetics—Part A: Systems and Humans*, 30(3), 286–297. https://ieeexplore.ieee.org/document/844354
- Generative AI and Security Operations Center Productivity: Evidence from Live Operations. (2024). *arXiv preprint* arXiv:2411.03116. https://arxiv.org/abs/2411.03116
- Randomized Controlled Trials for Phishing Triage Agent. (2025). *arXiv preprint* arXiv:2511.13860. https://arxiv.org/html/2511.13860

