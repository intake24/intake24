const sectionKeys = ['preMeals', 'postMeals', 'submission'];
const mealSectionKeys = [
  'preFoods',
  'foods',
  'postFoods',
  'foodsDeferred',
];

function isEmptyObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && !Object.keys(value).length;
}

function migratePrompt(prompt) {
  if (prompt.component === 'multi-prompt') {
    return {
      ...prompt,
      prompts: prompt.prompts.map(migratePrompt),
    };
  }

  if (prompt.component !== 'checkbox-list-prompt')
    return prompt;

  return {
    ...prompt,
    options: Object.fromEntries(
      Object.entries(prompt.options).map(([lang, options]) => [
        lang,
        options.map(({ action, ...option }) => option),
      ]),
    ),
    updateFoodActions: prompt.updateFoodActions ?? {},
  };
}

function revertPrompt(prompt) {
  if (prompt.component === 'multi-prompt') {
    return {
      ...prompt,
      prompts: prompt.prompts.map(revertPrompt),
    };
  }

  if (prompt.component !== 'checkbox-list-prompt' || !isEmptyObject(prompt.updateFoodActions))
    return prompt;

  const { updateFoodActions, ...rest } = prompt;
  return rest;
}

// Sections can be missing: 20251211140756-jsonb backfilled NULL scheme prompts with `{}`,
// and `meals.foodsDeferred` was added after other sections.
function mapSchemePrompts(prompts, callback) {
  const next = { ...prompts };

  for (const key of sectionKeys) {
    if (Array.isArray(prompts[key]))
      next[key] = prompts[key].map(callback);
  }

  if (prompts.meals) {
    next.meals = { ...prompts.meals };
    for (const key of mealSectionKeys) {
      if (Array.isArray(prompts.meals[key]))
        next.meals[key] = prompts.meals[key].map(callback);
    }
  }

  return next;
}

async function updatePrompts(queryInterface, transaction, callback) {
  const { QueryTypes } = queryInterface.sequelize;

  const schemes = await queryInterface.sequelize.query(
    'SELECT id, prompts FROM survey_schemes FOR UPDATE;',
    { type: QueryTypes.SELECT, transaction },
  );

  for (const { id, prompts } of schemes) {
    const next = mapSchemePrompts(prompts, callback);
    if (JSON.stringify(next) === JSON.stringify(prompts))
      continue;

    await queryInterface.sequelize.query(
      'UPDATE survey_schemes SET prompts = :prompts WHERE id = :id;',
      {
        type: QueryTypes.UPDATE,
        replacements: {
          id,
          prompts: JSON.stringify(next),
        },
        transaction,
      },
    );
  }

  const surveys = await queryInterface.sequelize.query(
    'SELECT id, survey_scheme_overrides FROM surveys FOR UPDATE;',
    { type: QueryTypes.SELECT, transaction },
  );

  for (const { id, survey_scheme_overrides: overrides } of surveys) {
    const next = {
      ...overrides,
      prompts: overrides.prompts.map(callback),
    };
    if (JSON.stringify(next) === JSON.stringify(overrides))
      continue;

    await queryInterface.sequelize.query(
      'UPDATE surveys SET survey_scheme_overrides = :overrides WHERE id = :id;',
      {
        type: QueryTypes.UPDATE,
        replacements: {
          id,
          overrides: JSON.stringify(next),
        },
        transaction,
      },
    );
  }

  const templates = await queryInterface.sequelize.query(
    'SELECT id, prompt FROM survey_scheme_prompts FOR UPDATE;',
    { type: QueryTypes.SELECT, transaction },
  );

  for (const { id, prompt } of templates) {
    const next = callback(prompt);
    if (JSON.stringify(next) === JSON.stringify(prompt))
      continue;

    await queryInterface.sequelize.query(
      'UPDATE survey_scheme_prompts SET prompt = :prompt WHERE id = :id;',
      {
        type: QueryTypes.UPDATE,
        replacements: {
          id,
          prompt: JSON.stringify(next),
        },
        transaction,
      },
    );
  }
}

/** @type {import('sequelize-cli').Migration} */
export default {
  up: queryInterface =>
    queryInterface.sequelize.transaction(transaction =>
      updatePrompts(queryInterface, transaction, migratePrompt),
    ),

  // Stripped checkbox option actions cannot be restored.
  down: queryInterface =>
    queryInterface.sequelize.transaction(transaction =>
      updatePrompts(queryInterface, transaction, revertPrompt),
    ),
};
