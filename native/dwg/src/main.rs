//! One conversion per process. The parent supplies private temporary paths and a timeout.
use std::{env, fs, process::ExitCode};

const MAX_INPUT: u64 = 200 << 20;

fn convert() -> Result<(), String> {
    let args: Vec<_> = env::args_os().skip(1).collect();
    let [mode, input, output] = args.as_slice() else {
        return Err("Expected DXF or DWG version code, input path, output path".into());
    };
    if fs::metadata(input).map_err(|e| e.to_string())?.len() > MAX_INPUT {
        return Err("Drawing exceeds 200 MiB".into());
    }
    let bytes = fs::read(input).map_err(|e| e.to_string())?;
    let data = if mode == "DXF" {
        let (data, notes) = craft_dwg::dwg_to_dxf_noted(&bytes, craft_dwg::Limits::DEFAULT)?;
        for note in notes {
            eprintln!("warning: {note}");
        }
        data
    } else {
        let code = mode.to_str().ok_or("Invalid DWG version")?;
        let (data, omitted) = craft_dwg::dxf_to_dwg_noted(&bytes, code)?;
        if !omitted.is_empty() {
            return Err(format!("Cannot save all records as DWG: {omitted:?}"));
        }
        if craft_dwg::version(&data).as_deref() != Some(code) {
            return Err(format!("Unexpected output version, requested {code}"));
        }
        data
    };
    fs::write(output, data).map_err(|e| e.to_string())
}

fn main() -> ExitCode {
    match convert() {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("{error}");
            ExitCode::FAILURE
        }
    }
}
