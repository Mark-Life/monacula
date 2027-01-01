// imara FOLDER NAME...: both ways of imara-diff with its clean-up, from two texts in memory to the changed lines.
use imara_diff::{Algorithm, Diff, InternedInput};
use std::time::Instant;
fn main() {
    let args: Vec<String> = std::env::args().collect();
    for name in &args[2..] {
        let old = std::fs::read(format!("{}/{}.old", args[1], name)).unwrap();
        let new = std::fs::read(format!("{}/{}.new", args[1], name)).unwrap();
        for (way, algorithm) in [("histogram", Algorithm::Histogram), ("myers", Algorithm::Myers)] {
            let mut lines = 0;
            let mut times: Vec<u128> = (0..7)
                .map(|_| {
                    let start = Instant::now();
                    let input = InternedInput::new(old.as_slice(), new.as_slice());
                    let mut diff = Diff::compute(algorithm, &input);
                    diff.postprocess_lines(&input);
                    lines = diff.count_additions() + diff.count_removals();
                    start.elapsed().as_nanos()
                })
                .collect();
            times.sort();
            println!("imara {way}\t{name}\t{}\t{lines}", times[3]);
        }
    }
}
