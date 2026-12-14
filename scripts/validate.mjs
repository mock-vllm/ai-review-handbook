#!/usr/bin/env node
/**
 * Validate handbook templates and examples without external services.
 * Requires the `yaml` package: npm install && npm run validate
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { parse } from "yaml";

const PAIRS = [
  {
    name: "template-minimal",
    profile: "templates/profile.minimal.yaml",
    labels: "templates/labels.yaml",
  },
  {
    name: "template-full",
    profile: "templates/profile.full.yaml",
    labels: "templates/labels.yaml",
  },
  {
    name: "example-mock-vllm-ascend",
    profile: "examples/mock-vllm-ascend/profile.yaml",
    labels: "examples/mock-vllm-ascend/labels.yaml",
  },
];

const VERDICTS = [
  "actionable",
  "needs_info",
  "likely_duplicate",
  "needs_maintainer",
  "out_of_scope",
];
const SCOPES = ["issues_only", "prs_only", "both"];
const CLOSE_POLICIES = [
  "none",
  "implemented_on_main_only",
  "age_gated_mostly_implemented",
];
const LABEL_ACTIONS = [
  "suggest_only",
  "add_allowlisted",
  "add_and_remove_allowlisted",
];
const REASON_CODES = [
  "false_positive",
  "false_negative",
  "severity_mismatch",
  "evidence_invalid",
  "not_actionable",
  "other",
];
const LABEL_ID = /^[a-z0-9-]+[:/][a-z0-9-]+$/;
const REPO_ID = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

const errors = [];

function fail(where, message) {
  errors.push(`${where}: ${message}`);
}

function loadYaml(path) {
  return parse(readFileSync(path, "utf8"));
}

function validateLabels(path) {
  const labels = loadYaml(path);
  const where = path;
  if (!labels || typeof labels !== "object") {
    fail(where, "expected an object");
    return new Set();
  }
  if (!labels.taxonomy_version) fail(where, "taxonomy_version is required");
  if (!Array.isArray(labels.dimensions) || labels.dimensions.length === 0) {
    fail(where, "dimensions must be a non-empty array");
  }
  if (!Array.isArray(labels.labels) || labels.labels.length === 0) {
    fail(where, "labels must be a non-empty array");
  }

  const dimensions = new Set(
    (labels.dimensions ?? []).map((dimension) => dimension?.id).filter(Boolean),
  );
  const labelIds = new Set();

  for (const label of labels.labels ?? []) {
    const id = label?.id;
    if (!id || !LABEL_ID.test(id)) {
      fail(where, `invalid label id: ${JSON.stringify(id)}`);
      continue;
    }
    if (labelIds.has(id)) fail(where, `duplicate label id: ${id}`);
    labelIds.add(id);
    if (!dimensions.has(label.dimension)) {
      fail(where, `label ${id} references unknown dimension ${label.dimension}`);
    }
    if (!label.name || !label.meaning) {
      fail(where, `label ${id} needs name and meaning`);
    }
    if (typeof label.protected !== "boolean") {
      fail(where, `label ${id} needs protected: true|false`);
    }
    if (typeof label.bot_mutable !== "boolean") {
      fail(where, `label ${id} needs bot_mutable: true|false`);
    }
    if (label.protected === true && label.bot_mutable !== false) {
      fail(where, `label ${id} is protected and must set bot_mutable: false`);
    }
  }

  for (const label of labels.labels ?? []) {
    for (const other of label.exclusive_with ?? []) {
      if (!labelIds.has(other)) {
        fail(where, `label ${label.id} exclusive_with unknown label ${other}`);
      }
    }
  }

  return labelIds;
}

function collectMarkdown(path) {
  const absolute = join(process.cwd(), path);
  if (!statSync(absolute).isDirectory()) {
    return absolute.endsWith(".md") ? [absolute] : [];
  }
  const files = [];
  for (const entry of readdirSync(absolute)) {
    const child = join(absolute, entry);
    if (statSync(child).isDirectory()) files.push(...collectMarkdown(join(path, entry)));
    else if (child.endsWith(".md")) files.push(child);
  }
  return files;
}

function validateFrontmatter(file) {
  const text = readFileSync(file, "utf8");
  if (!text.startsWith("---")) {
    fail(file, "missing YAML frontmatter");
    return;
  }
  const end = text.indexOf("\n---", 3);
  if (end < 0) {
    fail(file, "unterminated YAML frontmatter");
    return;
  }
  let meta;
  try {
    meta = parse(text.slice(3, end));
  } catch (error) {
    fail(file, `invalid frontmatter: ${error.message}`);
    return;
  }
  if (!meta?.title) fail(file, "frontmatter.title is required");
  if (!meta?.owner) fail(file, "frontmatter.owner is required");
  if (!["issue", "pr", "both"].includes(meta?.scope)) {
    fail(file, "frontmatter.scope must be issue | pr | both");
  }
}

function validateProfile(profilePath, labelIds) {
  const profile = loadYaml(profilePath);
  const where = profilePath;
  if (!profile || typeof profile !== "object") {
    fail(where, "expected an object");
    return;
  }

  if (!Number.isInteger(profile.profile_version) || profile.profile_version < 1) {
    fail(where, "profile_version must be a positive integer");
  }
  if (!profile.community) fail(where, "community is required");
  if (!Array.isArray(profile.repos) || profile.repos.length === 0) {
    fail(where, "repos must be a non-empty array");
  }
  for (const repo of profile.repos ?? []) {
    if (!REPO_ID.test(repo)) fail(where, `invalid repo: ${JSON.stringify(repo)}`);
  }
  if (!SCOPES.includes(profile.review_scope)) {
    fail(where, `review_scope must be one of ${SCOPES.join(", ")}`);
  }
  if (!CLOSE_POLICIES.includes(profile.close_policy)) {
    fail(where, `close_policy must be one of ${CLOSE_POLICIES.join(", ")}`);
  }
  if (!LABEL_ACTIONS.includes(profile.label_actions)) {
    fail(where, `label_actions must be one of ${LABEL_ACTIONS.join(", ")}`);
  }

  const projection = profile.verdict_labels ?? {};
  const keys = Object.keys(projection);
  if (keys.length !== VERDICTS.length || !VERDICTS.every((v) => keys.includes(v))) {
    fail(where, `verdict_labels must contain exactly: ${VERDICTS.join(", ")}`);
  }
  for (const [verdict, labels] of Object.entries(projection)) {
    if (!VERDICTS.includes(verdict)) continue;
    if (!Array.isArray(labels)) {
      fail(where, `verdict_labels.${verdict} must be an array`);
      continue;
    }
    for (const label of labels) {
      if (!labelIds.has(label)) {
        fail(where, `verdict_labels.${verdict} references unknown label ${label}`);
      }
    }
  }

  for (const label of profile.protected_labels ?? []) {
    if (!labelIds.has(label)) {
      fail(where, `protected_labels references unknown label ${label}`);
    }
  }

  if (typeof profile.feedback?.enabled !== "boolean") {
    fail(where, "feedback.enabled must be true|false");
  }
  for (const code of profile.feedback?.reason_codes ?? []) {
    if (!REASON_CODES.includes(code)) {
      fail(where, `unknown feedback reason code: ${code}`);
    }
  }

  if (!Array.isArray(profile.knowledge?.paths)) {
    fail(where, "knowledge.paths must be an array");
  } else {
    for (const path of profile.knowledge.paths) {
      const absolute = join(dirname(profilePath), path);
      try {
        statSync(absolute);
      } catch {
        fail(where, `knowledge path does not exist: ${path}`);
        continue;
      }
      for (const file of collectMarkdown(join(dirname(profilePath), path))) {
        validateFrontmatter(file);
      }
    }
  }

  if (profile.prompt_note && profile.prompt_note.length > 500) {
    fail(where, "prompt_note must be <= 500 characters");
  }
}

for (const pair of PAIRS) {
  const labelIds = validateLabels(pair.labels);
  validateProfile(pair.profile, labelIds);
  console.log(`checked ${pair.name}`);
}

if (errors.length) {
  console.error(`\n${errors.length} validation error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`\nvalidated ${PAIRS.length} profile/label pair(s)`);
