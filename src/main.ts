import './styles.css';
import { parts, partsById, questions, shuffle } from './content';
import type { Part, PartId } from './content';
import { createFallback } from './fallback';
import { icon } from './icons';
import { createViewer } from './scene';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const result = document.getElementById(id);
  if (!result) throw new Error('Missing element: ' + id);
  return result as T;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!
  ));
}

const studyMode = element<HTMLButtonElement>('study-mode');
const quizMode = element<HTMLButtonElement>('quiz-mode');
const wholeView = element<HTMLButtonElement>('whole-view');
const partView = element<HTMLButtonElement>('part-view');
const labelsToggle = element<HTMLButtonElement>('labels-toggle');
const partPanel = element('part-panel');
const viewport = element('viewport');
const studyList = element('study-list');
const partCard = element('part-card');
const quizContent = element('quiz-content');

type Response = { question: PartId; choice: PartId };
let mode: 'study' | 'quiz' = 'study';
let studySelection: PartId | null = null;
let isolated = false;
let labels = false;
let round = shuffle(questions);
let choiceOrder = shuffle(parts);
let responses: Response[] = [];
let current = 0;
let finished = false;
let viewer: ReturnType<typeof createViewer> | undefined;
let fallback: ReturnType<typeof createFallback> | undefined;

function setPressed(button: HTMLButtonElement, pressed: boolean) {
  button.setAttribute('aria-pressed', String(pressed));
}

function partButton(part: Part, quiz = false): string {
  const title = escapeHtml(quiz ? part.region : part.name);
  return '<li><button type="button" class="part-button" data-part="' + part.id + '"'
    + ' aria-pressed="false"><span class="part-index" style="--part-color:' + part.color + '">'
    + part.number + '</span><span class="part-name">' + title + '</span>'
    + '<span class="part-chevron">' + icon('chevron') + '</span></button></li>';
}

function renderStudySelection() {
  for (const button of studyList.querySelectorAll<HTMLButtonElement>('button[data-part]')) {
    setPressed(button, button.dataset.part === studySelection);
  }
  if (studySelection) {
    const part = partsById[studySelection];
    partCard.innerHTML = '<h3>' + escapeHtml(part.name) + '</h3><p>' + escapeHtml(part.description) + '</p>';
  } else {
    partCard.innerHTML = '<p>Выберите отруб на модели или в списке.</p>';
  }
  partView.disabled = !studySelection;
  setPressed(wholeView, !isolated);
  setPressed(partView, isolated);
}

function renderScene() {
  const study = mode === 'study';
  const selection = study ? studySelection : finished ? null : responses[current]?.choice ?? null;
  const individual = study && isolated ? studySelection : null;
  viewer?.select(selection);
  viewer?.isolate(individual);
  viewer?.setLabels(study && labels, study);
  fallback?.update(selection, individual, study && labels);
  const prompt = !study && !finished;
  element('quiz-prompt').hidden = !prompt;
  element('viewer-title').hidden = prompt;
  element('model-panel').setAttribute('aria-labelledby', prompt ? 'question' : 'viewer-title');
  element('viewer-title').textContent = individual ? partsById[individual].name : 'Модель туши';
}

function activatePart(id: PartId) {
  if (mode === 'study') {
    studySelection = id;
    renderStudySelection();
  } else {
    if (finished || responses[current]) return;
    responses.push({ question: round[current].answer, choice: id });
    renderQuiz();
    element('answer-feedback').focus();
  }
  renderScene();
}

function renderQuiz() {
  if (finished) {
    const mistakes = responses.filter(({ question, choice }) => question !== choice);
    const correct = round.length - mistakes.length;
    quizContent.innerHTML = '<div id="result-score" class="result-score" role="group" tabindex="-1" aria-label="Верных ответов ' + correct + ' из ' + round.length + '">'
      + '<b>' + correct + '</b><span>из ' + round.length + '<br>верных ответов</span></div>'
      + (mistakes.length
        ? '<h3>Повторите эти отрубы</h3><ul class="mistakes">' + mistakes.map(({ question, choice }) =>
          '<li><strong>' + escapeHtml(partsById[question].name) + '</strong><p>Ваш ответ — '
          + escapeHtml(partsById[choice].name) + '.</p><p>' + escapeHtml(partsById[question].description) + '</p></li>'
        ).join('') + '</ul>'
        : '<p class="all-correct">' + icon('check') + ' Все отрубы найдены верно.</p>')
      + '<button id="retry" class="primary" type="button">Пройти ещё раз</button>';
    return;
  }

  const response = responses[current];
  const target = partsById[round[current].answer];
  element('question').textContent = target.name;
  element('question-number').textContent = 'Вопрос ' + (current + 1) + ' из ' + round.length;
  const progress = element<HTMLProgressElement>('quiz-progress-bar');
  progress.max = round.length;
  progress.value = responses.length;
  quizContent.innerHTML = '<p class="quiz-instruction">Выберите область на модели или её положение в списке.</p>'
    + '<ul class="parts-list quiz-options" aria-label="Положения отрубов">' + choiceOrder.map(part => partButton(part, true)).join('') + '</ul>'
    + (response ? answerFeedback(response) : '');
  if (response) {
    for (const button of quizContent.querySelectorAll<HTMLButtonElement>('button[data-part]')) {
      button.disabled = true;
      setPressed(button, button.dataset.part === response.choice);
    }
  }
}

function answerFeedback({ choice, question }: Response): string {
  const correct = choice === question;
  return '<div id="answer-feedback" class="answer-feedback ' + (correct ? 'right' : 'wrong') + '" tabindex="-1">'
    + '<h4>' + (correct ? 'Верно' : 'Неверно') + '</h4><p>'
    + (correct ? escapeHtml(partsById[question].description) : 'Вы выбрали «'
      + escapeHtml(partsById[choice].name) + '». Правильный ответ — '
      + escapeHtml(partsById[question].name) + '. ' + escapeHtml(partsById[question].description))
    + '</p></div><button id="next-question" class="primary" type="button">'
    + (current + 1 === round.length ? 'Показать результат' : 'Следующий вопрос') + '</button>';
}

function resetRound() {
  round = shuffle(questions);
  choiceOrder = shuffle(parts);
  responses = [];
  current = 0;
  finished = false;
  viewer?.reset();
  renderQuiz();
  renderScene();
  element('question').focus();
}

function setMode(nextMode: 'study' | 'quiz') {
  if (mode === nextMode) return;
  mode = nextMode;
  const study = mode === 'study';
  setPressed(studyMode, study);
  setPressed(quizMode, !study);
  element('study-panel').hidden = !study;
  element('quiz-panel').hidden = study;
  element('view-switch').hidden = !study;
  labelsToggle.hidden = !study;
  partPanel.setAttribute('aria-labelledby', study ? 'panel-title' : 'quiz-title');
  if (!study) renderQuiz();
  renderScene();
  if (!study) viewer?.reset();
}

function listPick(event: MouseEvent) {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-part]');
  if (button && !button.disabled) activatePart(button.dataset.part as PartId);
}

function showFallback() {
  if (fallback) return;
  viewer = undefined;
  viewport.hidden = true;
  element('camera-tools').hidden = true;
  element('viewer-hint').hidden = true;
  element('fallback').hidden = false;
  fallback = createFallback(element('fallback'), activatePart);
  renderScene();
}

for (const node of document.querySelectorAll<HTMLElement>('[data-icon]')) node.innerHTML = icon(node.dataset.icon!);
element('part-count').textContent = String(parts.length);
studyList.innerHTML = parts.map(part => partButton(part)).join('');
studyList.addEventListener('click', listPick);
quizContent.addEventListener('click', event => {
  const button = (event.target as Element).closest('button');
  if (button?.id === 'retry') {
    resetRound();
  } else if (button?.id === 'next-question' && responses[current]) {
    current += 1;
    finished = current === round.length;
    renderQuiz();
    renderScene();
    element(finished ? 'result-score' : 'question').focus();
  } else {
    listPick(event);
  }
});
studyMode.addEventListener('click', () => setMode('study'));
quizMode.addEventListener('click', () => setMode('quiz'));
wholeView.addEventListener('click', () => {
  isolated = false;
  renderStudySelection();
  renderScene();
});
partView.addEventListener('click', () => {
  isolated = true;
  renderStudySelection();
  renderScene();
});
labelsToggle.addEventListener('click', () => {
  labels = !labels;
  setPressed(labelsToggle, labels);
  renderScene();
});
element('rotate-left').addEventListener('click', () => viewer?.rotate(1));
element('rotate-right').addEventListener('click', () => viewer?.rotate(-1));
element('zoom-in').addEventListener('click', () => viewer?.zoom(1.22));
element('zoom-out').addEventListener('click', () => viewer?.zoom(1 / 1.22));
element('reset-view').addEventListener('click', () => viewer?.reset());

const help = element<HTMLDialogElement>('help');
element('help-button').addEventListener('click', () => help.showModal());
element('close-help').addEventListener('click', () => help.close());

renderStudySelection();
try {
  viewer = createViewer(viewport, activatePart, showFallback);
} catch (error) {
  console.warn('Режим схемы', error);
  showFallback();
}
