import { describe, expect, it } from 'vitest';
import { runCppTrace } from './interpreter';
import type { CppTraceResult } from './interpreter';

function output(result: CppTraceResult): string {
  const last = result.steps.filter((step) => step.output !== undefined).pop();
  return last?.output ?? '';
}

function finalStep(result: CppTraceResult) {
  const step = result.steps[result.steps.length - 1];
  if (!step) throw new Error('the trace produced no steps');
  return step;
}

describe('runCppTrace', () => {
  it('traces a for loop, its variables and its output', () => {
    const result = runCppTrace(`#include <iostream>
using namespace std;

int main() {
    int total = 0;
    for (int i = 1; i <= 5; i++) {
        total += i;
    }
    cout << total << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('15\n');
    const lines = new Set(result.steps.map((step) => step.line));
    expect(lines.has(5)).toBe(true);
    expect(lines.has(7)).toBe(true);
    const last = finalStep(result);
    expect(last.type).toBe('return');
    expect(last.variables.total).toBe('15');
    // The loop variable is scoped to the for loop, as in C++.
    expect(last.variables.i).toBeUndefined();
    expect(result.steps.some((step) => step.variables.i === '5')).toBe(true);
    expect(result.steps.some((step) => step.variables.total === '15')).toBe(true);
    expect(last.callStack[0]?.name).toBe('main');
  });

  it('records recursion in the call stack and each return value', () => {
    const result = runCppTrace(`#include <iostream>
using namespace std;

int factorial(int n) {
    if (n <= 1) {
        return 1;
    }
    return n * factorial(n - 1);
}

int main() {
    cout << factorial(4) << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('24\n');

    const calls = result.steps
      .filter((step) => step.type === 'call')
      .map((step) => step.callStack[step.callStack.length - 1]?.name);
    expect(calls).toEqual(['main', 'factorial', 'factorial', 'factorial', 'factorial']);

    const returns = result.steps.filter((step) => step.type === 'return');
    expect(returns[0]?.message).toContain('factorial returned 1');
    expect(returns[returns.length - 2]?.message).toContain('factorial returned 24');
    expect(returns[returns.length - 1]?.message).toBe('Program finished');
  });

  it('sorts a vector and prints it with a range-for', () => {
    const result = runCppTrace(`#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> nums = {5, 2, 4, 1};
    for (int i = 0; i < (int)nums.size(); i++) {
        for (int j = 0; j < (int)nums.size() - i - 1; j++) {
            if (nums[j] > nums[j + 1]) {
                int temp = nums[j];
                nums[j] = nums[j + 1];
                nums[j + 1] = temp;
            }
        }
    }
    for (int value : nums) {
        cout << value << " ";
    }
    cout << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('1 2 4 5 \n');
    expect(finalStep(result).variables.nums).toBe('{1, 2, 4, 5}');
  });

  it('breaks out of a while loop on a match', () => {
    const result = runCppTrace(`#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> nums = {1, 3, 5, 7, 9, 11};
    int target = 7;
    int low = 0;
    int high = (int)nums.size() - 1;
    while (low <= high) {
        int mid = (low + high) / 2;
        if (nums[mid] == target) {
            cout << "found at " << mid << endl;
            break;
        }
        if (nums[mid] < target) {
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('found at 3\n');
  });

  it('passes scalars by value and references by reference', () => {
    const result = runCppTrace(`#include <iostream>
using namespace std;

int bump(int &x) {
    x = x + 10;
    return x;
}

int unchanged(int x) {
    x = x + 1;
    return x;
}

int main() {
    int a = 5;
    cout << bump(a) << " " << unchanged(a) << " " << a << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('15 16 15\n');
  });

  it('binds a local reference to the variable it names', () => {
    const result = runCppTrace(`#include <iostream>
using namespace std;

int main() {
    int a = 1;
    int &alias = a;
    alias = 7;
    cout << a << " " << alias << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('7 7\n');
  });

  it('accepts an array parameter and a const global size', () => {
    const result = runCppTrace(`#include <iostream>
using namespace std;

const int N = 3;

int sum(int values[], int count) {
    int total = 0;
    for (int i = 0; i < count; i++) {
        total += values[i];
    }
    return total;
}

int main() {
    int values[N] = {1, 2, 3};
    cout << sum(values, N) << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('6\n');
  });

  it('runs do-while and prints through printf', () => {
    const result = runCppTrace(`#include <iostream>
using namespace std;

int main() {
    int i = 0;
    do {
        i += 2;
    } while (i < 5);
    printf("i=%d pi=%.2f\\n", i, 3.14159);
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('i=6 pi=3.14\n');
  });

  it('shows strings and chars with C++ formatting', () => {
    const result = runCppTrace(`#include <iostream>
#include <string>
using namespace std;

int main() {
    string word = "abc";
    word.push_back('!');
    char letter = 'z';
    bool flag = true;
    double half = 0.5;
    cout << word << " " << word.size() << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('abc! 4\n');
    const last = finalStep(result);
    expect(last.variables.word).toBe('"abc!"');
    expect(last.variables.letter).toBe("'z'");
    expect(last.variables.flag).toBe('true');
    expect(last.variables.half).toBe('0.5');
  });

  it('sizes a vector from its constructor and grows it with push_back', () => {
    const result = runCppTrace(`#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> zeros(3, 7);
    zeros.push_back(9);
    int total = 0;
    for (int value : zeros) {
        total += value;
    }
    cout << zeros.size() << " " << total << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('4 30\n');
  });

  it('compares vectors element by element with == and !=', () => {
    const result = runCppTrace(`#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> nums = {1, 2, 3};
    vector<int> same = {1, 2, 3};
    vector<int> shorter = {1, 2};
    vector<int> other = {1, 2, 4};
    if (nums == same) cout << "same" << endl;
    if (nums != shorter) cout << "different size" << endl;
    if (nums != other) cout << "different value" << endl;
    cout << (nums == same) << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('same\ndifferent size\ndifferent value\n1\n');
  });

  it('assigns single characters through a string index', () => {
    const result = runCppTrace(`#include <iostream>
#include <string>
using namespace std;

int main() {
    string word = "code";
    word[0] = 'C';
    word[3] += 1;
    cout << word << " " << word[0] << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('Codf C\n');
    expect(finalStep(result).variables.word).toBe('"Codf"');
  });

  it('expands object-like #define constants where they are used', () => {
    const result = runCppTrace(`#include <iostream>
#define N 5
#define MOD 1000000007
#define HALF (N / 2)
using namespace std;

int main() {
    int total = 0;
    for (int i = 1; i <= N; i++) {
        total = (total + i) % MOD;
    }
    int values[N];
    for (int i = 0; i < N; i++) {
        values[i] = i * HALF;
    }
    cout << total << " " << values[N - 1] << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('15 8\n');
    // The loop bound and the array size come from the macro, not from a name.
    expect(finalStep(result).variables.total).toBe('15');
  });

  it('sorts and reverses a vector through its iterators', () => {
    const result = runCppTrace(`#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    vector<int> nums = {5, 2, 4, 1};
    sort(nums.begin(), nums.end());
    cout << nums[0] << " " << nums[3] << endl;
    reverse(nums.begin(), nums.end());
    for (int value : nums) {
        cout << value << " ";
    }
    cout << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('1 5\n5 4 2 1 \n');
    expect(finalStep(result).variables.nums).toBe('{5, 4, 2, 1}');
    // The sorted state shows up in the trace, not just in the final output.
    expect(result.steps.some((step) => step.variables.nums === '{1, 2, 4, 5}')).toBe(true);
  });

  it('shows the result of an in-place call on its own line', () => {
    const result = runCppTrace(`#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    vector<int> nums = {5, 2, 4, 1};
    sort(nums.begin(), nums.end());
    nums.push_back(9);
    int a = 4;
    int b = 7;
    swap(a, b);
    return 0;
}
`);

    expect(result.error).toBeUndefined();

    const doneAt = (line: number) =>
      result.steps.find((step) => step.type === 'line' && step.message.startsWith(`Line ${line} done:`));

    const sorted = doneAt(8);
    expect(sorted?.variables.nums).toBe('{1, 2, 4, 5}');
    // The result step comes right after the step for the same line, which still shows the old state.
    const beforeSort = result.steps[sorted!.id - 1];
    expect(beforeSort?.message).toBe('Line 8: sort(nums.begin(), nums.end());');
    expect(beforeSort?.variables.nums).toBe('{5, 2, 4, 1}');

    expect(doneAt(9)?.variables.nums).toBe('{1, 2, 4, 5, 9}');
    expect(doneAt(12)?.variables.a).toBe('7');
    expect(doneAt(12)?.variables.b).toBe('4');

    // Lines without an in-place call get no extra step.
    expect(result.steps.filter((step) => step.line === 10)).toHaveLength(1);
  });

  it('reads values for cin from the input box', () => {
    const result = runCppTrace(
      `#include <iostream>
using namespace std;

int main() {
    int n;
    double score;
    char grade;
    string name;
    int nums[2];
    cin >> n >> score >> grade >> name;
    cin >> nums[0] >> nums[1];
    cout << n << " " << score << " " << grade << " " << name << " " << nums[0] + nums[1] << endl;
    return 0;
}
`,
      '7 2.5 A ada\n3 4\n',
    );

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('7 2.5 A ada 7\n');
    // The value read on a line shows up in the trace right after that line.
    expect(result.steps.some((step) => step.variables.n === '7')).toBe(true);
  });

  it('names the input forms it cannot run yet', () => {
    const getline = runCppTrace(`#include <iostream>
#include <string>
using namespace std;
int main() {
    string line;
    getline(cin, line);
    return 0;
}
`);
    expect(getline.error).toContain('getline is not supported');

    const condition = runCppTrace(`#include <iostream>
using namespace std;
int main() {
    int n;
    while (cin >> n) {
        cout << n << endl;
    }
    return 0;
}
`, '5');
    expect(condition.error).toContain('reading input in a condition is not supported');
  });

  it('asks for more input when cin runs out of values', () => {
    const result = runCppTrace(`#include <iostream>
using namespace std;

int main() {
    int n;
    cin >> n;
    return 0;
}
`);

    expect(result.error).toContain('needs more input');
    expect(result.error).toContain('Input box');
    expect(result.errorLine).toBe(6);
    // The line number is shown once, by the page.
    expect(result.error).not.toContain('(line');
  });

  it('sorts strings in place, as std::sort does', () => {
    const result = runCppTrace(`#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
using namespace std;

int main() {
    vector<string> names = {"pear", "apple", "fig"};
    sort(names.begin(), names.end());
    cout << names[0] << " " << names[2] << endl;
    return 0;
}
`);

    expect(result.error).toBeUndefined();
    expect(output(result)).toBe('apple pear\n');
  });

  it('explains the iterator forms it cannot run yet', () => {
    const arithmetic = runCppTrace(`#include <vector>
#include <algorithm>
using namespace std;
int main() {
    vector<int> nums = {3, 1, 2};
    reverse(nums.begin(), nums.begin() + 1);
    return 0;
}
`);
    expect(arithmetic.error).toContain('iterator arithmetic');

    const notIterators = runCppTrace(`#include <vector>
#include <algorithm>
using namespace std;
int main() {
    vector<int> nums = {3, 1, 2};
    sort(nums.size(), 0);
    return 0;
}
`);
    expect(notIterators.error).toContain('needs iterators');

    // A third argument is rejected before it is evaluated, so the message names the form to use.
    const comparator = runCppTrace(`#include <vector>
#include <algorithm>
using namespace std;
bool cmp(int a, int b) { return a < b; }
int main() {
    vector<int> nums = {3, 1, 2};
    sort(nums.begin(), nums.end(), cmp);
    return 0;
}
`);
    expect(comparator.error).toContain('needs two iterators');
  });

  it('names function-like macros as unsupported', () => {
    const result = runCppTrace('#define SQ(x) ((x) * (x))\nint main() { return SQ(2); }\n');

    expect(result.steps).toHaveLength(0);
    expect(result.error).toContain('function-like macros are not supported');
    expect(result.errorLine).toBe(1);
  });

  it('reports syntax errors with their line', () => {
    const result = runCppTrace('int main() {\n    int x = ;\n}\n');

    expect(result.steps).toHaveLength(0);
    expect(result.error).toContain('Syntax error:');
    expect(result.errorLine).toBe(2);
  });

  it('reports runtime errors as an exception step', () => {
    const result = runCppTrace(`int main() {
    int a = 1;
    int b = 0;
    cout << a / b;
    return 0;
}
`);

    expect(result.error).toContain('division by zero');
    expect(finalStep(result).type).toBe('exception');
  });

  it('names what the subset does not support', () => {
    const result = runCppTrace('struct Point { int x; };\nint main() { return 0; }\n');

    expect(result.steps).toHaveLength(0);
    expect(result.error).toContain('structs are not supported');
  });

  it('refuses the cases it would otherwise trace wrongly', () => {
    const rangeRef = runCppTrace(`#include <vector>
using namespace std;
int main() {
    vector<int> nums = {1, 2};
    for (int &value : nums) value = 0;
    return 0;
}
`);
    expect(rangeRef.error).toContain('not supported');

    const arrayGrow = runCppTrace(`int main() {
    int values[2] = {1, 2};
    values.push_back(3);
    return 0;
}
`);
    expect(arrayGrow.error).toContain('fixed size');
  });

  it('stops an endless loop instead of hanging', () => {
    const result = runCppTrace(`int main() {
    int i = 0;
    while (true) {
        i++;
    }
    return 0;
}
`);

    expect(result.limitReached).toBe(true);
    expect(result.error).toContain('infinite loop');
    expect(result.steps.length).toBeLessThanOrEqual(5000);
  });
});
