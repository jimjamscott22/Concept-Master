/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState, type MouseEvent } from "react"

export interface ConceptVisualMeta {
  src: string
  alt: string
  caption?: string
  note?: string
}

const conceptVisuals: Record<string, ConceptVisualMeta> = {
  "abstract-data-type": {
    src: "/concepts/abstract-data-type.svg",
    alt: "Java’s List interface lists operations such as add and get above an abstraction boundary. ArrayList uses a resizable array and LinkedList uses linked nodes below it.",
    caption: "Visual: ArrayList and LinkedList both implement the List contract with different storage structures.",
  },
  acid: {
    src: "/concepts/acid.svg",
    alt: "Diagram showing the four ACID properties — Atomicity, Consistency, Isolation, Durability — around a central transaction.",
    caption: "Visual: ACID guarantees make database transactions safe and predictable.",
  },
  "adapter-pattern": {
    src: "/concepts/adapter-pattern.svg",
    alt: "Diagram showing a client calling an adapter that translates requests for a legacy API.",
    caption: "Visual: an adapter changes the interface while preserving the wrapped object's behavior.",
  },
  "agent-handoff": {
    src: "/concepts/agent-handoff.svg",
    alt: "An outgoing session records the goal, branch, evidence, and next step. A receiving session checks those details against the checkout before resuming.",
    caption: "Visual: A handoff gives the next session enough evidence to verify state and continue.",
  },
  "agent-harness": {
    src: "/concepts/agent-harness.svg",
    alt: "A request enters the harness. It assembles context for the model, checks a proposed tool call, runs an allowed call, and feeds the result into the next model turn.",
    caption: "Visual: The harness manages context, tool execution, and task state around each model call.",
  },
  "ai-coding-agent": {
    src: "/concepts/ai-coding-agent.svg",
    alt: "Diagram of the agentic loop: read the codebase, plan steps, call a tool to act, observe the result, and repeat until the goal is met.",
    caption: "Visual: an agent repeats read, plan, act, observe until the task is done.",
  },
  array: {
    src: "/concepts/array.svg",
    alt: "Diagram showing indexed array slots and constant-time access by index.",
    caption: "Visual: contiguous indexed slots with direct O(1) lookup.",
  },
  arraylist: {
    src: "/concepts/arraylist.svg",
    alt: "A Java ArrayList with four items fills its backing array. Appending a fifth item allocates a larger array, copies A through D into the same indices, and writes E after them.",
    caption: "Visual: ArrayList keeps indexed elements in a backing array and grows that array when capacity runs out.",
  },
  "asynchronous-programming": {
    src: "/concepts/asynchronous-programming.svg",
    alt: "Diagram showing an asynchronous task starting I/O, continuing other work, and resuming after completion.",
    caption: "Visual: asynchronous code keeps making progress while I/O is waiting, then resumes when the result is ready.",
  },
  "atomic-operation": {
    src: "/concepts/atomic-operation.svg",
    alt: "The shared counter begins at zero. Thread A’s atomic increment takes it to one, and thread B’s atomic increment takes it to two. Each update is shown as a single step with no observable partial result.",
    caption: "Visual: Two atomic increments both count. Each appears to other threads as a single indivisible update.",
  },
  authentication: {
    src: "/concepts/authentication.svg",
    alt: "Diagram showing a user proving identity before access is granted.",
    caption: "Visual: authentication verifies who a user or system is.",
  },
  authorization: {
    src: "/concepts/authorization.svg",
    alt: "Diagram showing a permission check deciding whether an authenticated user may act.",
    caption: "Visual: authorization decides what an authenticated identity can access or do.",
  },
  "big-o-notation": {
    src: "/concepts/big-o-notation.svg",
    alt: "Chart comparing common Big O growth curves.",
    caption: "Visual: how common complexity classes grow as input size increases.",
  },
  "binary-search": {
    src: "/concepts/binary-search.svg",
    alt: "Diagram showing binary search halving a sorted array around the midpoint.",
    caption: "Visual: inspect the midpoint, then discard half the search space.",
  },
  "binary-search-tree": {
    src: "/concepts/binary-search-tree.svg",
    alt: "Binary search tree diagram showing left values smaller and right values larger.",
    caption: "Visual: BST ordering rule for left and right subtrees.",
  },
  "blue-green-deployment": {
    src: "/concepts/blue-green-deployment.svg",
    alt: "Diagram showing live traffic moving from a blue environment to a validated green environment, with a rollback path.",
    caption: "Visual: traffic switches between two complete environments for fast release and rollback.",
  },
  "breadth-first-search": {
    src: "/concepts/breadth-first-search.svg",
    alt: "Breadth-first search traversal diagram with level-order visits and a queue.",
    caption: "Visual: BFS explores one level at a time using a queue.",
  },
  "builder-pattern": {
    src: "/concepts/builder-pattern.svg",
    alt: "A RequestBuilder sets the method and URL, optionally adds a header, and then builds the Request.",
    caption: "Visual: A builder collects the required and optional settings step by step before creating the product.",
  },
  "canary-deployment": {
    src: "/concepts/canary-deployment.svg",
    alt: "A timeline shows version 2 receiving 5 percent, then 25 percent, then 100 percent of traffic as server metrics stay healthy. A failed health check routes all traffic back to version 1.",
    caption: "Visual: Start with a small traffic share, monitor health, then expand the rollout or route traffic back to the stable version.",
  },
  cdn: {
    src: "/concepts/cdn.svg",
    alt: "A browser requests an asset from a CDN edge. On a cache hit, the edge serves the stored copy. On a cache miss, the edge fetches from the origin, caches the response when allowed, and serves the browser.",
    caption: "Visual: A nearby CDN edge can serve cached assets directly. A miss sends the edge back to the origin.",
  },
  "ci-cd": {
    src: "/concepts/ci-cd.svg",
    alt: "A code change enters continuous integration to build and test. A passing build moves to continuous delivery, where it is packaged and promoted to staging before a production release.",
    caption: "Visual: Continuous integration validates changes. Continuous delivery prepares a passing artifact for a repeatable release.",
  },
  closure: {
    src: "/concepts/closure.svg",
    alt: "Diagram showing an inner function retaining access to an outer variable.",
    caption: "Visual: returned inner functions can still use variables captured from outer scope.",
  },
  "coding-agent-evals": {
    src: "/concepts/coding-agent-evals.svg",
    alt: "A task prompt, fixed repository snapshot, and acceptance checks define an evaluation. The agent produces a patch, which is scored for test results and unrelated changes.",
    caption: "Visual: A coding agent eval uses a repeatable task and explicit checks to measure the result.",
  },
  "composition-vs-inheritance": {
    src: "/concepts/composition-vs-inheritance.svg",
    alt: "Dog extends Animal to inherit breathe. A retriever has a Fetcher and a Swimmer and calls those objects to fetch or swim.",
    caption: "Visual: Inheritance extends a base type. Composition delegates work to objects held by the caller.",
  },
  "condition-variable": {
    src: "/concepts/condition-variable.svg",
    alt: "Diagram showing a consumer waiting on a condition variable while a producer notifies after updating shared state under a mutex.",
    caption: "Visual: waiters sleep while holding no lock; a notifier wakes them after changing state.",
  },
  cohesion: {
    src: "/concepts/cohesion.svg",
    alt: "Diagram contrasting a cohesive module with related responsibilities against a low-cohesion module with scattered duties.",
    caption: "Visual: high cohesion keeps related responsibilities grouped around one clear purpose.",
  },
  containerization: {
    src: "/concepts/containerization.svg",
    alt: "One app image contains the app, runtime, and libraries. The same image starts two isolated containers. Both containers on this host share its operating system kernel.",
    caption: "Visual: Containers start from packaged images. Containers on the same host use its kernel while running isolated processes.",
  },
  "content-security-policy": {
    src: "/concepts/content-security-policy.svg",
    alt: "Diagram showing a web page request checked by a Content Security Policy before trusted or blocked scripts load.",
    caption: "Visual: CSP restricts which sources a browser may load or execute.",
  },
  "context-compaction": {
    src: "/concepts/context-compaction.svg",
    alt: "Long conversation history, file excerpts, and tool logs become a compact summary containing the goal, constraints, changes, evidence, and next step.",
    caption: "Visual: Compaction frees space for new work by condensing earlier context into a smaller working summary.",
  },
  "context-manager": {
    src: "/concepts/context-manager.svg",
    alt: "After open creates the file object, Python calls its enter method, binds the returned file, and runs the with block. Both normal completion and an exception go through exit logic, which closes the file.",
    caption: "Visual: After a successful entry, Python runs the context manager’s cleanup when the with block exits.",
  },
  "context-switch": {
    src: "/concepts/context-switch.svg",
    alt: "On one CPU core, thread A runs until a timer interrupt. The kernel saves A’s registers, program counter and stack pointer, loads the saved state for thread B, and resumes B.",
    caption: "Visual: A context switch saves the outgoing thread’s CPU state and restores the incoming thread’s state so it can resume.",
  },
  "context-window": {
    src: "/concepts/context-window.svg",
    alt: "Diagram of a fixed token budget bar filled by system prompt, instructions, history, and file content, with older content pushed out once the limit is reached.",
    caption: "Visual: everything the model sees shares one fixed token budget.",
  },
  coupling: {
    src: "/concepts/coupling.svg",
    alt: "Diagram comparing tight coupling through concrete details with loose coupling through a small interface.",
    caption: "Visual: loose coupling lets parts collaborate through small contracts instead of implementation details.",
  },
  "cpu-scheduling": {
    src: "/concepts/cpu-scheduling.svg",
    alt: "Diagram showing a ready queue of processes, a scheduler choosing the next task for the CPU, and a timer interrupt returning control.",
    caption: "Visual: the scheduler picks who runs next; the timer interrupt brings control back.",
  },
  "cross-site-scripting-xss": {
    src: "/concepts/cross-site-scripting-xss.svg",
    alt: "Diagram contrasting unsafe HTML rendering with safe text rendering to prevent XSS.",
    caption: "Visual: untrusted input should be rendered as text, not executed as script.",
  },
  csrf: {
    src: "/concepts/csrf.svg",
    alt: "Diagram contrasting a forged cross-site request carrying a session cookie with a legitimate request that also supplies a CSRF token.",
    caption: "Visual: CSRF tokens let a server reject forged cookie-bearing requests from another site.",
  },
  "database-view": {
    src: "/concepts/database-view.svg",
    alt: "The active_users view stores a SELECT that chooses id and name from users where active is true. When queried, it returns Ada’s selected fields and skips inactive Bo.",
    caption: "Visual: A standard view exposes the result of a saved query over its underlying tables.",
  },
  deadlock: {
    src: "/concepts/deadlock.svg",
    alt: "Diagram showing two threads stuck waiting on each other's locks.",
    caption: "Visual: circular waiting between threads and locks causes progress to stop.",
  },
  "dependency-injection": {
    src: "/concepts/dependency-injection.svg",
    alt: "App setup supplies an SMTP mailer to a NotificationService constructor. Test setup can supply a fake mailer to the same constructor. The service calls send through the Mailer interface.",
    caption: "Visual: Constructor injection lets app setup and test setup supply different implementations of the same dependency.",
  },
  "depth-first-search": {
    src: "/concepts/depth-first-search.svg",
    alt: "Depth-first search diagram showing one branch explored deeply before backtracking.",
    caption: "Visual: DFS dives down a branch first, then backtracks to remaining paths.",
  },
  deque: {
    src: "/concepts/deque.svg",
    alt: "A deque holds A, B, and C. At the left, appendleft inserts before A and popleft removes A. At the right, append inserts after C and pop removes C.",
    caption: "Visual: Both ends support insertion and removal, so one deque can serve as a queue or a stack.",
  },
  "dijkstra-algorithm": {
    src: "/concepts/dijkstra-algorithm.svg",
    alt: "Weighted graph diagram showing tentative distances, the closest unsettled node, and an edge relaxation step.",
    caption: "Visual: Dijkstra repeatedly chooses the closest unsettled node and relaxes its outgoing edges.",
  },
  dns: {
    src: "/concepts/dns.svg",
    alt: "Diagram showing a DNS query resolving a domain name to an IP address.",
    caption: "Visual: DNS translates a human-readable domain into the server's IP address.",
  },
  "dns-record": {
    src: "/concepts/dns-record.svg",
    alt: "Diagram showing DNS record types for a domain resolving to connection data such as IP addresses and mail servers.",
    caption: "Visual: DNS records store typed answers for names, addresses, mail routing, and metadata.",
  },
  "dry-principle": {
    src: "/concepts/dry-principle.svg",
    alt: "Diagram showing duplicated formatting logic replaced by a single reusable rule.",
    caption: "Visual: DRY keeps important knowledge in one authoritative representation.",
  },
  "dynamic-programming": {
    src: "/concepts/dynamic-programming.svg",
    alt: "Diagram showing dynamic programming reusing cached subproblem results.",
    caption: "Visual: cache overlapping subproblems instead of recomputing them.",
  },
  embeddings: {
    src: "/concepts/embeddings.svg",
    alt: "An embedding model maps a search query and two documents to numeric vectors. A two-dimensional illustration places the query “Reset my password” close to “Change your login password” and farther from “Parcel tracking.”",
    caption: "Visual: A similarity search ranks stored vectors against the query vector to find related content.",
  },
  encapsulation: {
    src: "/concepts/encapsulation.svg",
    alt: "Diagram showing object state protected behind methods in a class.",
    caption: "Visual: class internals stay protected behind a controlled public interface.",
  },
  encryption: {
    src: "/concepts/encryption.svg",
    alt: "Diagram showing plaintext transformed into ciphertext using a key.",
    caption: "Visual: readable data becomes protected ciphertext through encryption.",
  },
  "factory-pattern": {
    src: "/concepts/factory-pattern.svg",
    alt: "Diagram showing a factory receiving a type parameter and producing different concrete objects.",
    caption: "Visual: the client asks a factory to create objects without knowing the concrete class.",
  },
  "facade-pattern": {
    src: "/concepts/facade-pattern.svg",
    alt: "Diagram showing a client calling a facade that coordinates loader, analyzer, and exporter subsystem steps.",
    caption: "Visual: a facade offers one simple entry point over a multi-step subsystem.",
  },
  "feature-flag": {
    src: "/concepts/feature-flag.svg",
    alt: "The deployed checkout has both tax engines. A tax_engine flag that is off selects the legacy engine. Turning it on selects the new engine with the same deployed code.",
    caption: "Visual: A runtime flag can release or disable a feature without redeploying the application.",
  },
  "file-descriptor": {
    src: "/concepts/file-descriptor.svg",
    alt: "A process passes descriptor 3 to read. The kernel uses the index to find the open file in that process’s descriptor table. Entries 0, 1, and 2 are standard input, output, and error.",
    caption: "Visual: A file descriptor is a per-process table index that lets system calls refer to an open resource.",
  },
  "foreign-key": {
    src: "/concepts/foreign-key.svg",
    alt: "Two orders reference customer 7 by its primary key. An attempted order referencing customer 99 is rejected because the customers table has no matching row.",
    caption: "Visual: A foreign key requires each non-null reference to match a key in the parent table.",
  },
  "garbage-collection": {
    src: "/concepts/garbage-collection.svg",
    alt: "Diagram contrasting reachable objects with unreachable objects eligible for cleanup.",
    caption: "Visual: unreachable objects can be reclaimed automatically by the runtime.",
  },
  "git-branching-and-switching": {
    src: "/concepts/git-branching-and-switching.svg",
    alt: "Main and feature initially point to commit B. HEAD points to feature after switching, and a new commit C advances feature while main stays at B.",
    caption: "Visual: A new commit advances the checked-out branch. HEAD identifies which branch is checked out.",
  },
  "git-history-search-and-debugging": {
    src: "/concepts/git-history-search-and-debugging.svg",
    alt: "A is known good and E is known bad. Testing C marks it bad, so the search narrows to B and C. B passes, making C the first bad commit in this history.",
    caption: "Visual: Git bisect uses a repeatable test to narrow a good-to-bad commit range.",
  },
  "git-inspecting-and-comparing-changes": {
    src: "/concepts/git-inspecting-and-comparing-changes.svg",
    alt: "HEAD holds the last commit, the index contains staged edits, and the working tree contains current files. Git diff compares the working tree to the index, git diff --staged compares the index to HEAD, and git diff HEAD compares the working tree to HEAD for tracked changes.",
    caption: "Visual: Choose the git diff command that compares the two snapshots you want to inspect.",
  },
  "git-merging-rebasing-and-cherry-picking": {
    src: "/concepts/git-merging-rebasing-and-cherry-picking.svg",
    alt: "From a common commit A, main has C and the feature has B then D. A merge creates M with parents C and D. A rebase replays B and D as new commits on C. Cherry-picking D alone applies its change as D prime on C.",
    caption: "Visual: A merge can join two histories. Rebase replays a series of commits, while cherry-pick applies only the selected commits.",
  },
  "git-remotes-and-synchronization": {
    src: "/concepts/git-remotes-and-synchronization.svg",
    alt: "Fetch updates the local origin/main tracking reference from main on the remote. Pull fetches and then integrates into local main. Push publishes local commits to the remote branch.",
    caption: "Visual: Fetch updates your view of the remote, pull also integrates, and push publishes local commits.",
  },
  "git-setup-help-and-repository-creation": {
    src: "/concepts/git-setup-help-and-repository-creation.svg",
    alt: "A local directory becomes a repository with git init. A remote repository can be copied with git clone, which normally configures origin. Repository-local settings override user-global settings, which override system settings.",
    caption: "Visual: Use init for a directory and clone for an existing repository. Check the source of settings with git config --list --show-origin.",
  },
  "git-staging-and-committing": {
    src: "/concepts/git-staging-and-committing.svg",
    alt: "The working tree has edits to app.py and notes.md. Git add app.py copies that file’s current content to the index. Git commit records the staged snapshot. The notes.md edit remains unstaged.",
    caption: "Visual: Git commit records the index. Changes left unstaged stay in the working tree.",
  },
  "git-stashing-and-worktrees": {
    src: "/concepts/git-stashing-and-worktrees.svg",
    alt: "Git stash puts tracked edits aside and later reapplies them in the same directory. Git worktree keeps the first branch checked out while opening another branch in a second directory backed by the same repository.",
    caption: "Visual: Stash when you need to put edits aside. Use another worktree when both branches need their own working directories.",
  },
  "git-tags-and-releases": {
    src: "/concepts/git-tags-and-releases.svg",
    alt: "The annotated tag v2.0.0 points to tested commit B and carries release metadata. Commits C and D arrive later and main advances to D. The release tag still points to B.",
    caption: "Visual: Tag the tested release commit so it stays easy to find as the branch moves forward.",
  },
  "git-undoing-restoring-and-cleaning-up": {
    src: "/concepts/git-undoing-restoring-and-cleaning-up.svg",
    alt: "A decision guide maps file changes to restore, a local branch tip to reset, a published commit to revert, a lost branch tip to reflog, and untracked files to a git clean dry run.",
    caption: "Visual: Match the undo command to the state you want to change.",
  },
  "gitops": {
    src: "/concepts/gitops.svg",
    alt: "Git declares three replicas while the cluster has two. A controller reads both, detects the difference, and reconciles the cluster to three replicas.",
    caption: "Visual: A GitOps controller continuously compares live state with versioned configuration and corrects drift.",
  },
  graph: {
    src: "/concepts/graph.svg",
    alt: "Graph diagram showing nodes connected by edges.",
    caption: "Visual: graphs model entities as vertices and relationships as edges.",
  },
  graphql: {
    src: "/concepts/graphql.svg",
    alt: "A client requests a book’s title and the name of its author. The server validates the selection against the schema, resolves those fields, and returns nested JSON that mirrors the query.",
    caption: "Visual: A GraphQL query selects fields and nested relationships, and the response follows that shape.",
  },
  "group-by": {
    src: "/concepts/group-by.svg",
    alt: "Orders with totals 20 and 15 for user 7 form one group and sum to 35. The order for user 8 forms its own group and sums to 10.",
    caption: "Visual: GROUP BY user_id with SUM(total) returns one row per user with the sum of that user’s orders.",
  },
  "hash-map": {
    src: "/concepts/hash-map.svg",
    alt: "Diagram showing keys hashed into buckets in a hash map.",
    caption: "Visual: a hash function routes keys into buckets for fast lookup.",
  },
  heap: {
    src: "/concepts/heap.svg",
    alt: "Min-heap tree diagram showing the smallest value at the root.",
    caption: "Visual: heap ordering keeps the highest-priority value near the top.",
  },
  "human-in-the-loop": {
    src: "/concepts/human-in-the-loop.svg",
    alt: "A system proposes a release. A person reviews it and chooses to approve and run it, request edits and review again, or reject and stop it.",
    caption: "Visual: A human decision can gate a consequential action while the system prepares the proposal.",
  },
  idempotency: {
    src: "/concepts/idempotency.svg",
    alt: "Diagram showing repeated PUT requests reaching a server while the final state remains unchanged.",
    caption: "Visual: an idempotent operation can be retried without creating duplicate effects.",
  },
  "higher-order-function": {
    src: "/concepts/higher-order-function.svg",
    alt: "Diagram showing a function passed into another function to produce a result.",
    caption: "Visual: higher-order functions take functions as input or return them as output.",
  },
  http: {
    src: "/concepts/http.svg",
    alt: "Diagram of an HTTP request from client to server and a response back.",
    caption: "Visual: HTTP request-response flow between a client and server.",
  },
  "incident-response": {
    src: "/concepts/incident-response.svg",
    alt: "An error spike triggers an alert. The team identifies its impact, rolls back to restore service, fixes the cause, and reviews the incident to assign follow-up actions.",
    caption: "Visual: Mitigate user impact first, then fix the cause and turn the review into follow-up work.",
  },
  "index-database": {
    src: "/concepts/index-database.svg",
    alt: "Diagram showing a database index pointing quickly to matching rows.",
    caption: "Visual: indexes help the database jump directly to matching rows.",
  },
  inode: {
    src: "/concepts/inode.svg",
    alt: "Diagram showing a filename pointing to an inode, which stores metadata and points to data blocks.",
    caption: "Visual: filenames point to inodes; inodes describe and locate file data.",
  },
  "infrastructure-as-code": {
    src: "/concepts/infrastructure-as-code.svg",
    alt: "Versioned configuration defines a private logs bucket. The team reviews the proposed changes in a plan, then applies the plan to create the bucket.",
    caption: "Visual: Infrastructure definitions can be reviewed, versioned, and applied through a repeatable workflow.",
  },
  inheritance: {
    src: "/concepts/inheritance.svg",
    alt: "Diagram showing a parent class with child classes inheriting and overriding behavior.",
    caption: "Visual: subclasses reuse parent behavior and specialize it.",
  },
  interrupt: {
    src: "/concepts/interrupt.svg",
    alt: "Diagram showing the CPU pausing a running program to enter an interrupt service routine after a device IRQ, then resuming.",
    caption: "Visual: a device IRQ detours the CPU into an ISR, then execution resumes where it left off.",
  },
  "kadane-algorithm": {
    src: "/concepts/kadane-algorithm.svg",
    alt: "For the values minus 2, 4, minus 1, 2, minus 5, the best sums ending at each index are minus 2, 4, 3, 5, and 0. The run restarts at 4, then extends through minus 1 and 2 to reach a maximum of 5.",
    caption: "Visual: At each value, compare starting a new subarray with extending the current one, and track the best sum seen.",
  },
  "kernel-vs-user-mode": {
    src: "/concepts/kernel-vs-user-mode.svg",
    alt: "Diagram showing user-mode applications crossing into kernel mode via a syscall trap, with the kernel managing hardware and isolation.",
    caption: "Visual: user code must trap into the kernel to do anything privileged.",
  },
  "json-web-token-jwt": {
    src: "/concepts/json-web-token-jwt.svg",
    alt: "Diagram showing a JWT split into header, payload, and signature parts with a reminder that signing is not encryption.",
    caption: "Visual: JWTs carry signed claims in header, payload, and signature segments.",
  },
  "kiss-principle": {
    src: "/concepts/kiss-principle.svg",
    alt: "Diagram contrasting an overbuilt curved path with a simple direct path through the same requirement.",
    caption: "Visual: KISS favors clear solutions with fewer moving parts.",
  },
  "latency-vs-throughput": {
    src: "/concepts/latency-vs-throughput.svg",
    alt: "Diagram comparing latency as one request duration with throughput as many requests completed per second.",
    caption: "Visual: latency measures one operation's wait; throughput measures total completed work.",
  },
  "load-balancer": {
    src: "/concepts/load-balancer.svg",
    alt: "Diagram showing client requests distributed by a load balancer across healthy backends while an unhealthy backend is excluded.",
    caption: "Visual: a load balancer sends traffic only to healthy backend servers.",
  },
  "linked-list": {
    src: "/concepts/linked-list.svg",
    alt: "Linked list diagram showing nodes connected by next pointers.",
    caption: "Visual: each node stores data plus a pointer to the next node.",
  },
  "map-filter-reduce": {
    src: "/concepts/map-filter-reduce.svg",
    alt: "Diagram showing a pipeline: input list through map, filter, and reduce to a single result.",
    caption: "Visual: map transforms, filter selects, reduce combines — no explicit loops needed.",
  },
  "memory-leak": {
    src: "/concepts/memory-leak.svg",
    alt: "Diagram showing retained references causing memory usage to grow over time.",
    caption: "Visual: memory leaks happen when unneeded data stays referenced.",
  },
  "model-context-protocol": {
    src: "/concepts/model-context-protocol.svg",
    alt: "Diagram showing one MCP client connecting through a standard JSON-RPC protocol to multiple independent MCP servers such as filesystem, database, and GitHub.",
    caption: "Visual: MCP lets one client talk to many tool servers through a single standard protocol.",
  },
  "model-view-controller": {
    src: "/concepts/model-view-controller.svg",
    alt: "Diagram showing Model, View, and Controller boxes connected to separate application state, presentation, and coordination responsibilities.",
    caption: "Visual: MVC separates data, rendering, and request coordination.",
  },
  mutex: {
    src: "/concepts/mutex.svg",
    alt: "Diagram showing one thread owning a mutex inside a critical section while a second thread waits.",
    caption: "Visual: a mutex gives one thread exclusive ownership of a critical section while others wait.",
  },
  "merge-sort": {
    src: "/concepts/merge-sort.svg",
    alt: "Diagram showing merge sort splitting an array and merging it back sorted.",
    caption: "Visual: divide into halves, sort recursively, then merge.",
  },
  normalization: {
    src: "/concepts/normalization.svg",
    alt: "Diagram showing an unnormalized table splitting into normalized related tables to eliminate redundancy.",
    caption: "Visual: normalization splits repeated data into related tables linked by foreign keys.",
  },
  object: {
    src: "/concepts/object.svg",
    alt: "Diagram showing a class blueprint and an instantiated object with state and behavior.",
    caption: "Visual: objects are runtime instances created from classes.",
  },
  "observability": {
    src: "/concepts/observability.svg",
    alt: "A latency metric shows when checkout slowed down. A request trace locates the slow span in payments, and a correlated log reports that a connection timed out.",
    caption: "Visual: Metrics, traces, and logs answer different questions about the same system behavior.",
  },
  "observer-pattern": {
    src: "/concepts/observer-pattern.svg",
    alt: "Diagram showing a subject notifying multiple observers after a state change.",
    caption: "Visual: one subject can broadcast updates to many subscribed observers.",
  },
  oauth: {
    src: "/concepts/oauth.svg",
    alt: "Diagram showing a user, app, authorization server, and API exchanging delegated access without sharing the user's password.",
    caption: "Visual: OAuth gives apps delegated access through authorization grants and tokens.",
  },
  "orchestration": {
    src: "/concepts/orchestration.svg",
    alt: "An orchestrator schedules three web replicas across two nodes. When one replica fails on node B, the orchestrator starts a replacement to restore the desired count.",
    caption: "Visual: An orchestrator places workloads and reconciles failures to keep the desired number of replicas running.",
  },
  "page-fault": {
    src: "/concepts/page-fault.svg",
    alt: "Diagram showing a virtual page access trapping into the kernel page-fault handler, which routes to a minor fault, major fault, or SIGSEGV.",
    caption: "Visual: touching an absent page traps to the kernel, which fixes it up — or kills you.",
  },
  "plan-mode": {
    src: "/concepts/plan-mode.svg",
    alt: "During planning, the agent reads the repository and outlines changes and checks. A review step leads to implementation, where the agent applies the plan.",
    caption: "Visual: Plan mode makes the intended changes and checks reviewable before implementation starts.",
  },
  pointer: {
    src: "/concepts/pointer.svg",
    alt: "Diagram showing a pointer variable storing a memory address that points to another variable's location.",
    caption: "Visual: pointers store addresses, enabling indirection and dynamic memory access.",
  },
  polymorphism: {
    src: "/concepts/polymorphism.svg",
    alt: "Diagram showing one interface producing different behavior across object types.",
    caption: "Visual: the same method call can behave differently depending on the object.",
  },
  "producer-consumer": {
    src: "/concepts/producer-consumer.svg",
    alt: "Diagram showing multiple producer threads pushing items into a bounded buffer and consumer threads pulling them out.",
    caption: "Visual: a bounded buffer decouples producers from consumers, with waits on full/empty.",
  },
  "process-vs-thread": {
    src: "/concepts/process-vs-thread.svg",
    alt: "Diagram comparing isolated process address spaces with threads sharing code and heap while retaining separate stacks.",
    caption: "Visual: processes isolate memory, while threads share process resources but keep separate stacks.",
  },
  promise: {
    src: "/concepts/promise.svg",
    alt: "A pending promise can settle at most once. It becomes fulfilled with a value or rejected with a reason. With await, fulfillment gives back the value and rejection throws the reason.",
    caption: "Visual: Once settled, a promise stays fulfilled or rejected. Await yields the value or throws the reason.",
  },
  "proxy-pattern": {
    src: "/concepts/proxy-pattern.svg",
    alt: "Diagram showing a client calling a proxy that performs authorization and caching before forwarding to a real object.",
    caption: "Visual: a proxy stands in front of a real object to control access or add behavior.",
  },
  "pure-function": {
    src: "/concepts/pure-function.svg",
    alt: "Diagram contrasting a pure function with deterministic output and no side effects versus an impure function that mutates external state.",
    caption: "Visual: pure functions always return the same result and never touch external state.",
  },
  queue: {
    src: "/concepts/queue.svg",
    alt: "Diagram showing a queue with front dequeue and back enqueue operations.",
    caption: "Visual: queues process items in first-in, first-out order.",
  },
  "quick-sort": {
    src: "/concepts/quick-sort.svg",
    alt: "Diagram showing quick sort partitioning values around a pivot.",
    caption: "Visual: quick sort partitions around a pivot, then sorts each side recursively.",
  },
  "race-condition": {
    src: "/concepts/race-condition.svg",
    alt: "Diagram showing two threads interfering while updating shared state.",
    caption: "Visual: concurrent timing issues can corrupt shared state without coordination.",
  },
  recursion: {
    src: "/concepts/recursion.svg",
    alt: "Diagram showing a function calling itself on smaller inputs until a base case is reached.",
    caption: "Visual: recursion solves a problem by reducing it until a base case stops the calls.",
  },
  "reference-counting": {
    src: "/concepts/reference-counting.svg",
    alt: "Names a and b initially refer to one object, so its count is two. Deleting b drops the count to one. Deleting a drops it to zero, so the object is reclaimed.",
    caption: "Visual: A reference-counted object can be reclaimed when its last strong reference is removed.",
  },
  "repository-instructions": {
    src: "/concepts/repository-instructions.svg",
    alt: "Repository guidance on test commands and local guidance on frontend conventions are combined with the current task before the agent edits a frontend file.",
    caption: "Visual: Repository instructions supply durable project conventions and verification commands for the current task.",
  },
  "retrieval-augmented-generation": {
    src: "/concepts/retrieval-augmented-generation.svg",
    alt: "At question time a retriever looks up relevant passages in the document index. The question and the retrieved passages are given to the language model, which generates an answer.",
    caption: "Visual: RAG gives the model relevant passages at question time so it can base the answer on retrieved material.",
  },
  "rolling-deployment": {
    src: "/concepts/rolling-deployment.svg",
    alt: "A service starts with three version 1 replicas. The rollout replaces one replica at a time, waiting for the new replica to become ready before removing an old one.",
    caption: "Visual: A rolling deployment keeps serving requests as ready replicas of the new version take over in batches.",
  },
  "secrets-management": {
    src: "/concepts/secrets-management.svg",
    alt: "An app authenticates to a secrets manager with its workload identity. A policy grants access, a short-lived credential is returned at runtime, and an audit log records the access event.",
    caption: "Visual: A secrets manager grants access by identity, supplies credentials at runtime, and records access for auditing.",
  },
  semaphore: {
    src: "/concepts/semaphore.svg",
    alt: "A semaphore starts with two available permits. Threads A and B acquire one each. C waits when no permits are available, then acquires a permit after A releases one.",
    caption: "Visual: A counting semaphore bounds concurrent access. Waiters can acquire a permit when one is released.",
  },
  "separation-of-concerns": {
    src: "/concepts/separation-of-concerns.svg",
    alt: "Diagram showing data access, business rules, and rendering separated into connected responsibility boxes.",
    caption: "Visual: separate concerns change independently and connect through small interfaces.",
  },
  signal: {
    src: "/concepts/signal.svg",
    alt: "Diagram showing a terminal event routed by the operating system as SIGINT to a running process.",
    caption: "Visual: signals are asynchronous notifications delivered by the operating system.",
  },
  rest: {
    src: "/concepts/rest.svg",
    alt: "Diagram showing REST resources, HTTP verbs, and stateless API requests.",
    caption: "Visual: REST combines resource URLs, HTTP verbs, and stateless requests.",
  },
  singleton: {
    src: "/concepts/singleton.svg",
    alt: "Diagram showing multiple callers receiving the same shared singleton instance.",
    caption: "Visual: a singleton pattern ensures one shared instance is reused.",
  },
  "sliding-window": {
    src: "/concepts/sliding-window.svg",
    alt: "Two length-three windows move across 4, 2, 7, 1, 5. The first sums to 13. Sliding one position drops 4, adds 1, and updates the sum to 10.",
    caption: "Visual: For a fixed-size sum, slide one index at a time and update the total with the outgoing and incoming values.",
  },
  "sql-join": {
    src: "/concepts/sql-join.svg",
    alt: "Diagram showing two related tables combined through a join condition.",
    caption: "Visual: SQL joins connect related rows across multiple tables.",
  },
  "solid-principles": {
    src: "/concepts/solid-principles.svg",
    alt: "Diagram showing five blocks labeled S, O, L, I, and D with short object-oriented design guidance.",
    caption: "Visual: SOLID groups five guidelines for flexible, testable object-oriented design.",
  },
  stack: {
    src: "/concepts/stack.svg",
    alt: "Diagram showing a stack with push and pop operations at the top.",
    caption: "Visual: stacks process items in last-in, first-out order.",
  },
  "stack-vs-heap-memory": {
    src: "/concepts/stack-vs-heap-memory.svg",
    alt: "Diagram comparing stack memory with LIFO function frames and heap memory with scattered dynamic allocations.",
    caption: "Visual: stack is fast and automatic; heap is flexible but needs management.",
  },
  "strategy-pattern": {
    src: "/concepts/strategy-pattern.svg",
    alt: "Diagram showing a context object delegating to interchangeable strategy implementations.",
    caption: "Visual: the strategy pattern lets you swap algorithms at runtime without changing the context.",
  },
  "template-method-pattern": {
    src: "/concepts/template-method-pattern.svg",
    alt: "Diagram showing a base class algorithm skeleton with subclasses customizing read, parse, and save steps.",
    caption: "Visual: template method fixes the workflow order while subclasses fill selected steps.",
  },
  tcp: {
    src: "/concepts/tcp.svg",
    alt: "Diagram showing a TCP handshake and reliable client-server communication.",
    caption: "Visual: TCP establishes a reliable, ordered connection before sending data.",
  },
  thread: {
    src: "/concepts/thread.svg",
    alt: "Diagram showing multiple threads sharing a process's memory while keeping separate stacks.",
    caption: "Visual: threads run concurrently while sharing process memory.",
  },
  "thread-pool": {
    src: "/concepts/thread-pool.svg",
    alt: "Diagram showing tasks queuing into a shared task queue while a fixed pool of worker threads pulls and executes them.",
    caption: "Visual: a fixed worker pool pulls from a shared queue — amortizes thread cost, caps concurrency.",
  },
  tls: {
    src: "/concepts/tls.svg",
    alt: "Diagram showing a TLS handshake, certificate verification, and encrypted session.",
    caption: "Visual: TLS secures traffic through identity checks and encryption.",
  },
  "tool-permissions": {
    src: "/concepts/tool-permissions.svg",
    alt: "A proposed tool call reaches a policy check. The check can allow it, require approval, or deny it. Only an allowed or approved request continues to execution within sandbox limits.",
    caption: "Visual: The permission policy decides whether a particular tool request may proceed.",
  },
  "tool-use": {
    src: "/concepts/tool-use.svg",
    alt: "Diagram showing the model requesting a tool call with structured arguments, the application executing it, and the result being returned to the model.",
    caption: "Visual: the model only requests a tool call; the surrounding app decides whether to run it.",
  },
  transaction: {
    src: "/concepts/transaction.svg",
    alt: "Diagram showing the transaction flow from BEGIN through operations to COMMIT or ROLLBACK.",
    caption: "Visual: a transaction groups operations into an all-or-nothing unit of work.",
  },
  "tree-traversal": {
    src: "/concepts/tree-traversal.svg",
    alt: "The same binary tree yields preorder A B D E C, inorder D B E A C, postorder D E B C A, and level order A B C D E.",
    caption: "Visual: Depth-first orders differ in when they visit the root. Level order visits nodes one depth at a time.",
  },
  trie: {
    src: "/concepts/trie.svg",
    alt: "Prefix tree diagram showing shared character paths for several words and terminal word markers.",
    caption: "Visual: a trie stores words by sharing their common character prefixes.",
  },
  "two-pointer": {
    src: "/concepts/two-pointer.svg",
    alt: "To find a pair summing to 9 in the sorted array 1, 3, 4, 6, 11, first move the right pointer left because 1 plus 11 is too large. Then move the left pointer right because 1 plus 6 is too small. The pointers meet the target at 3 plus 6.",
    caption: "Visual: For a sorted pair-sum search, move the right pointer on a high sum and the left pointer on a low sum.",
  },
  udp: {
    src: "/concepts/udp.svg",
    alt: "Diagram showing UDP datagrams sent without delivery guarantees.",
    caption: "Visual: UDP favors speed by sending datagrams without built-in reliability.",
  },
  "union-sql": {
    src: "/concepts/union-sql.svg",
    alt: "One query returns Ada and Bo, and another returns Bo and Cy. UNION returns Ada, Bo, and Cy once each. UNION ALL returns both occurrences of Bo.",
    caption: "Visual: UNION removes duplicate rows from the combined results, while UNION ALL preserves them.",
  },
  "virtual-memory": {
    src: "/concepts/virtual-memory.svg",
    alt: "Diagram showing a virtual address translated through a TLB and page table to a physical memory frame, with a page-fault path.",
    caption: "Visual: virtual addresses are translated through page tables before reaching physical memory.",
  },
  websocket: {
    src: "/concepts/websocket.svg",
    alt: "Diagram showing a persistent two-way WebSocket connection between client and server.",
    caption: "Visual: WebSockets enable long-lived bidirectional real-time communication.",
  },
  "worktree-isolation": {
    src: "/concepts/worktree-isolation.svg",
    alt: "One Git repository supplies history to two checkouts. The developer uses the main checkout while the agent edits files on a feature branch in a separate worktree.",
    caption: "Visual: An agent worktree has its own working files and index while sharing Git history.",
  },
  yagni: {
    src: "/concepts/yagni.svg",
    alt: "Diagram contrasting speculative future features with the smaller current requirement that should be built now.",
    caption: "Visual: YAGNI keeps work focused on requirements that exist now.",
  },
}

interface ConceptVisualProps {
  slug: string
  name: string
}

export function getConceptVisual(slug: string): ConceptVisualMeta | undefined {
  return conceptVisuals[slug]
}

export function hasConceptVisual(slug: string): boolean {
  return Boolean(getConceptVisual(slug))
}

export function ConceptVisual({ slug, name }: ConceptVisualProps) {
  const visual = getConceptVisual(slug)
  const [isZoomOpen, setIsZoomOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!isZoomOpen || !dialog) return

    if (!dialog.open) {
      dialog.showModal()
    }

    const handleClose = () => setIsZoomOpen(false)
    dialog.addEventListener("close", handleClose)

    return () => {
      dialog.removeEventListener("close", handleClose)
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [isZoomOpen])

  if (!visual) return null

  const title = `${name} at a glance`

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      setIsZoomOpen(false)
    }
  }

  return (
    <section className="mt-6 rounded-xl border border-border bg-surface/70 p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted">Visual Representation</p>
          <p className="text-sm text-text">{title}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setIsZoomOpen(true)}
        className="group relative block w-full overflow-hidden rounded-lg border border-border bg-bg text-left
                   focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-bg"
        aria-label={`Open larger visual diagram for ${name}`}
      >
        <img
          src={visual.src}
          alt={visual.alt}
          className="w-full object-cover transition-transform duration-200 group-hover:scale-[1.01]"
          loading="lazy"
        />
        <span className="absolute right-3 top-3 rounded-md border border-border bg-bg/90 px-2 py-1
                         font-mono text-[10px] uppercase tracking-wider text-muted opacity-0 shadow-sm
                         transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          Zoom
        </span>
      </button>
      {visual.caption && <p className="mt-3 text-xs text-muted">{visual.caption}</p>}
      {visual.note && (
        <p className="mt-2 rounded-md border border-border bg-code/60 px-3 py-2 text-xs leading-relaxed text-muted">
          {visual.note}
        </p>
      )}

      <dialog
        ref={dialogRef}
        onClick={handleBackdropClick}
        className="w-[min(92vw,72rem)] max-w-6xl rounded-xl border border-border bg-surface p-0 text-text shadow-2xl
                   backdrop:bg-bg/80 backdrop:backdrop-blur-sm"
        aria-label={`${name} visual diagram expanded view`}
      >
        <div className="flex max-h-[90vh] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wider text-muted">Visual Representation</p>
              <p className="truncate text-sm font-medium text-text">{title}</p>
            </div>
            <button
              type="button"
              onClick={() => setIsZoomOpen(false)}
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-border
                         font-mono text-lg leading-none text-muted transition-colors hover:border-accent hover:text-accent
                         focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-surface"
              aria-label="Close expanded visual diagram"
            >
              ×
            </button>
          </div>
          <div className="overflow-auto bg-bg p-4">
            <img
              src={visual.src}
              alt={visual.alt}
              className="mx-auto max-h-[70vh] w-full max-w-none rounded-lg border border-border bg-bg object-contain"
            />
          </div>
          {(visual.caption || visual.note) && (
            <div className="border-t border-border px-4 py-3 text-xs leading-relaxed text-muted">
              {visual.caption && <p>{visual.caption}</p>}
              {visual.note && <p className="mt-2">{visual.note}</p>}
            </div>
          )}
        </div>
      </dialog>
    </section>
  )
}
