"""Tests of scripts/ecs_deploy.py: after the migration, close_requires turns on in every business what an app on now
requires, as a one-off task of the migration's family with only its command replaced, and the deploy waits for it and
stops before any service changes if it fails.

The fake aws answers close_requires's task (close1) from FAKE_CLOSE_*; by default it stops at once and exits 0.
"""

import json

from ecs_deploy_doubles import DeployCase

OVERRIDES = json.dumps({"containerOverrides": [{"name": "hub-migrate",
                                                "command": ["python", "manage.py", "close_requires"]}]},
                       separators=(",", ":"))
NETWORK = '{"awsvpcConfiguration":{"subnets":["s"],"securityGroups":["g"],"assignPublicIp":"ENABLED"}}'
CLOSE_TASK = "arn:task/erplora-prod/close1"


class CloseRequiresTest(DeployCase):
    def test_it_runs_in_the_migration_s_new_revision_with_only_its_command_replaced(self):
        self.assertEqual(0, self.deploy())
        self.assertEqual(
            ["ecs run-task --cluster erplora-prod --launch-type FARGATE --task-definition "
             f"arn:td/erplora-prod-hub-migrate:2 --network-configuration {NETWORK} --overrides {OVERRIDES} "
             "--started-by deploy-abc123 --region eu-south-2 --output json"],
            [call for call in self.calls() if "--overrides" in call])

    def test_it_runs_once_the_migration_has_succeeded_and_before_any_service_changes(self):
        self.assertEqual(0, self.deploy())
        self.assertEqual(2, len(self.lines("^ecs run-task ")))
        self.assertLess(self.line_of(r"migrate1 .*containers\[\?name=='hub-migrate'\]\.exitCode"),
                        self.line_of("run-task .*--overrides"))
        self.assertLess(self.line_of(r"close1 .*containers\[\?name=='hub-migrate'\]\.exitCode"),
                        self.line_of("update-service"))
        self.assertIn(f"running hub-migrate: arn:task/erplora-prod/migrate1\nrunning close_requires: {CLOSE_TASK}\n"
                      "updated hub\n", self.out)

    def test_it_is_polled_until_it_is_stopped(self):
        self.assertEqual(0, self.deploy(FAKE_TASK_STATUSES="STOPPED", FAKE_CLOSE_TASK_STATUSES="PENDING RUNNING STOPPED"))
        self.assertEqual(3, len(self.lines("describe-tasks .*close1 .*lastStatus")))
        self.assertEqual(["15", "15"], self.pauses())
        self.assertLess(self.last_line_of("describe-tasks .*close1"), self.line_of("update-service"))

    def test_a_failed_migration_never_runs_it(self):
        self.assertEqual(1, self.deploy(FAKE_MIGRATE_EXIT="1"))
        self.assertFalse(self.called("--overrides|close1"))

    def test_one_that_fails_changes_no_service_and_names_its_code_and_log_group(self):
        for code in ("1", "137"):
            with self.subTest(code):
                self.assertEqual(1, self.deploy(FAKE_CLOSE_EXIT=code))
                self.assertFalse(self.called("update-service|put-parameter"))
                self.assertIn(f"::error::close_requires exited with code {code}; logs in "
                              "/ecs/erplora-prod-hub-migrate\n", self.out)

    def test_one_that_cannot_start_shows_the_failures_and_changes_no_service(self):
        self.assertEqual(1, self.deploy(FAKE_CLOSE_RUN_TASK_FAILURE="RESOURCE:ENI"))
        self.assertFalse(self.called("close1|update-service|put-parameter"))
        self.assertIn('::error::close_requires did not start: [{"arn":"arn:capacity","reason":"RESOURCE:ENI"}]\n',
                      self.out)

    def test_one_that_never_ran_shows_the_stopped_reason(self):
        reason = "CannotPullContainerError: pull image manifest has been retried 1 time(s)"
        self.assertEqual(1, self.deploy(FAKE_CLOSE_EXIT="None", FAKE_CLOSE_STOPPED_REASON=reason))
        self.assertFalse(self.called("update-service"))
        self.assertIn(f"::error::close_requires stopped without running: {reason}\n", self.out)

    def test_one_that_outlasts_the_timeout_is_left_running_and_no_service_changes(self):
        self.assertEqual(1, self.deploy(FAKE_TASK_STATUSES="STOPPED", FAKE_CLOSE_TASK_STATUSES="RUNNING",
                                        MIGRATE_TIMEOUT_SECONDS="0", apart=True))
        self.assertFalse(self.called("update-service|put-parameter|stop-task"))
        self.assertEqual(f"::error::close_requires is still RUNNING after 0s; it was left running ({CLOSE_TASK}) and "
                         "no service changed; logs in /ecs/erplora-prod-hub-migrate\n".encode(), self.stderr)

    def test_pre_runs_it_in_its_own_cluster_and_family(self):
        self.assertEqual(0, self.deploy(ENVIRONMENT="pre"))
        self.assertTrue(self.called("^ecs run-task --cluster erplora-pre .*--task-definition "
                                    "arn:td/erplora-pre-hub-migrate:2 .*--overrides "))
        self.assertEqual(1, self.deploy(ENVIRONMENT="pre", FAKE_CLOSE_EXIT="1"))
        self.assertIn("::error::close_requires exited with code 1; logs in /ecs/erplora-pre-hub-migrate\n", self.out)
