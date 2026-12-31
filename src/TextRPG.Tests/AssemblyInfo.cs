using Xunit;

// Loc es estado estático compartido por todo el dominio: los tests que cambian el idioma
// no deben ejecutarse en paralelo con los que esperan los textos en español.
[assembly: CollectionBehavior(DisableTestParallelization = true)]
