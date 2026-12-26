Feature: Meta
  # These rules are about the rules themselves: how they are written down and listed.
  # - Feature file: a file like this one. It holds rules, and below each rule the examples that check it. Such an
  #   example is a "scenario".
  # - Rule ID: the title of a rule, for example `File.UndoRestores`. The part before the dot is its area.
  # - Overview: `.doc/rules-overview.md`, a table of all rules, made from the feature files. Its column "Scenarios" counts the
  #   scenarios of a rule. "Cases" counts how often they run, because a scenario with a table runs once for each row.
  # - The files "A.feature" and "B.feature" exist only inside the tests. "A.feature:2" means line 2 of this file.

  Rule: Meta.FeatureStructure
    The tests fail if a feature file is not valid Gherkin (the language of these files) or if a scenario does not belong to a rule. The error names the file and the line. So no scenario is left out of the overview without anybody noticing.

    Scenario: A scenario outside a Rule is reported with file and line
      Given a feature file "A.feature" containing:
        """
        Feature: X
          Scenario: S
            Given a step
        """
      When the feature catalog is checked
      Then the problems are:
        | problem                                          |
        | A.feature:2: scenario "S" is not inside a Rule.  |

    Scenario: A file that is not valid Gherkin is reported with file and line
      Given a feature file "A.feature" containing:
        """
        Bogus
        """
      When the feature catalog is checked
      Then the problems are:
        | problem                          |
        | A.feature:1: not valid Gherkin. |

    Scenario: A well-formed file has no problem
      Given a feature file "A.feature" containing:
        """
        Feature: X
          Rule: Area.Name
            A rule.

            Scenario: S
              Given a step
        """
      When the feature catalog is checked
      Then there are no problems

    Scenario: The repository has no problems
      Given the repository feature files
      When the feature catalog is checked
      Then there are no problems

  Rule: Meta.FeatureRuleIds
    Every rule has an ID in the form `<Area>.<RuleName>`, and no two rules have the same one, also not in two files. If this is not so, the tests fail, and the error names the file and the line of each place. So an ID in a commit or in a document always means exactly one rule.

    Scenario: The same ID in two files is one problem naming both places
      Given a feature file "A.feature" containing:
        """
        Feature: X
          Rule: Status.X
            A rule.
        """
      And a feature file "B.feature" containing:
        """
        Feature: Y
          Rule: Status.X
            Another rule.
        """
      When the feature catalog is checked
      Then the problems are:
        | problem                                                   |
        | duplicate rule ID "Status.X": A.feature:2 and B.feature:2. |

    Scenario: A title that is not an ID is reported
      Given a feature file "A.feature" containing:
        """
        Feature: X
          Rule: rejecting stamps
            A rule.
        """
      When the feature catalog is checked
      Then the problems are:
        | problem                                                                          |
        | A.feature:2: invalid rule ID "rejecting stamps" (expected <Area>.<RuleName>). |

    Scenario: A valid, unique ID has no problem
      Given a feature file "A.feature" containing:
        """
        Feature: X
          Rule: Status.X
            A rule.
        """
      When the feature catalog is checked
      Then there are no problems

  Rule: Meta.RuleStatusDerived
    The overview shows for each rule whether it is tested. ✅ means that the rule has a scenario, ❌ that it has none. Three tags above a rule change this. `@partial` gives ◐: only a part is tested, so the rule needs a scenario and a line `Gaps:` that says what is not tested. `@deprecated` gives ⛔: the rule is no longer valid and must not have a scenario. `@defect` adds 🐞: Graspmark has a known bug here.

    Scenario: A rule with a scenario is tested
      Given a feature file "A.feature" containing:
        """
        Feature: X
          Rule: Area.Name
            A rule.

            Scenario: S
              Given a step
        """
      When the feature catalog is checked
      Then rule "Area.Name" has status tested
      And there are no problems

    Scenario: A rule with only a description is untested
      Given a feature file "A.feature" containing:
        """
        Feature: X
          Rule: Area.Name
            A rule.
        """
      When the feature catalog is checked
      Then rule "Area.Name" has status untested
      And there are no problems

    Scenario: A partial rule with a scenario and a Gaps line is partial
      Given a feature file "A.feature" containing:
        """
        Feature: X
          @partial
          Rule: Area.Name
            A rule.
            Gaps: the empty case

            Scenario: S
              Given a step
        """
      When the feature catalog is checked
      Then rule "Area.Name" has status partial
      And there are no problems

    Scenario: A partial rule without a Gaps line is a problem
      Given a feature file "A.feature" containing:
        """
        Feature: X
          @partial
          Rule: Area.Name
            A rule.

            Scenario: S
              Given a step
        """
      When the feature catalog is checked
      Then the problems are:
        | problem |
        | A.feature:3: rule "Area.Name" is @partial but has no "Gaps:" line. |

    Scenario: A partial rule without a scenario is a problem
      Given a feature file "A.feature" containing:
        """
        Feature: X
          @partial
          Rule: Area.Name
            A rule.
            Gaps: everything
        """
      When the feature catalog is checked
      Then the problems are:
        | problem |
        | A.feature:3: rule "Area.Name" is @partial but has no scenario. |

    Scenario: A deprecated rule with a scenario is a problem
      Given a feature file "A.feature" containing:
        """
        Feature: X
          @deprecated
          Rule: Area.Name
            A rule.

            Scenario: S
              Given a step
        """
      When the feature catalog is checked
      Then the problems are:
        | problem |
        | A.feature:3: rule "Area.Name" is @deprecated but has scenarios. |

    Scenario: A deprecated rule without scenarios is deprecated
      Given a feature file "A.feature" containing:
        """
        Feature: X
          @deprecated
          Rule: Area.Name
            A rule.
        """
      When the feature catalog is checked
      Then rule "Area.Name" has status deprecated
      And there are no problems

    Scenario: A defect tag adds to the status
      Given a feature file "A.feature" containing:
        """
        Feature: X
          @defect
          Rule: Area.Name
            A rule.

            Scenario: S
              Given a step
        """
      When the feature catalog is checked
      Then rule "Area.Name" has status tested+defect
      And there are no problems

    Scenario: An unknown tag is ignored
      Given a feature file "A.feature" containing:
        """
        Feature: X
          @wip
          Rule: Area.Name
            A rule.

            Scenario: S
              Given a step
        """
      When the feature catalog is checked
      Then rule "Area.Name" has status tested
      And there are no problems

  @partial
  Rule: Meta.OverviewCurrent
    The overview in the repository always fits the feature files. If it does not, the tests fail until the developer has made it again with `npm --prefix test run rules:overview`, which runs the tests with `UPDATE_RULES_OVERVIEW=1`. A difference only in the line endings does not count.
    Gaps: three things are checked by hand only: making the overview again, the error for an old or missing overview, and that line endings do not count.

    Scenario: The overview lists tested and untested rules with counts and escapes the pipe
      Given a feature file "A.feature" containing:
        """
        Feature: X
          Rule: A.Tested
            Covers a | b.

            Scenario Outline: S
              Given a step <n>

              Examples:
                | n |
                | 1 |
                | 2 |
                | 3 |

          Rule: A.Missing
            Nothing yet.
        """
      When the overview is rendered
      Then the overview is:
        """
        # Rules overview

        Generated from the feature files. Do not edit by hand: run the tests with UPDATE_RULES_OVERVIEW=1 to regenerate.

        ✅ 1 · ◐ 0 · ❌ 1 · ⛔ 0 · 🐞 0

        ## A

        | ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
        |---|---|---|---|---|---|---|
        | A.Tested | Covers a \| b. | ✅ | 1 | 3 |  | A.feature |
        | A.Missing | Nothing yet. | ❌ | 0 | 0 |  | A.feature |
        """

    Scenario: The overview shows partial, deprecated and defect rules per area
      Given a feature file "B.feature" containing:
        """
        Feature: Y
          @partial
          Rule: B.Part
            Partly covered.
            Gaps: the empty case

            Scenario: S
              Given a step

          @deprecated
          Rule: B.Old
            Retired.

          @defect
          Rule: B.Bug
            Known to be wrong.

            Scenario: T
              Given a step
        """
      When the overview is rendered
      Then the overview is:
        """
        # Rules overview

        Generated from the feature files. Do not edit by hand: run the tests with UPDATE_RULES_OVERVIEW=1 to regenerate.

        ✅ 1 · ◐ 1 · ❌ 0 · ⛔ 1 · 🐞 1

        ## B

        | ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
        |---|---|---|---|---|---|---|
        | B.Part | Partly covered. | ◐ | 1 | 1 | the empty case | B.feature |
        | B.Old | Retired. | ⛔ | 0 | 0 |  | B.feature |
        | B.Bug | Known to be wrong. | ✅ 🐞 | 1 | 1 |  | B.feature |
        """

    Scenario: The committed overview is current
      Given the repository feature files
      When the overview is rendered
      Then the committed overview is current
