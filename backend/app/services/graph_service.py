from neo4j import Session

def search_drugs(session: Session, query: str, limit: int = 10):
    cypher = """
    MATCH (d:Drug)
    WHERE toLower(d.name) CONTAINS toLower($query)
    RETURN d.id AS id, d.name AS name
    LIMIT $limit
    """
    result = session.run(cypher, query=query, limit=limit)
    return [record.data() for record in result]

def search_diseases(session: Session, query: str, limit: int = 10):
    cypher = """
    MATCH (d:Disease)
    WHERE toLower(d.name) CONTAINS toLower($query)
    RETURN d.id AS id, d.name AS name
    LIMIT $limit
    """
    result = session.run(cypher, query=query, limit=limit)
    return [record.data() for record in result]

def get_drug_info(session: Session, drug_id: str):
    cypher = "MATCH (d:Drug {id: $drug_id}) RETURN properties(d) AS info"
    result = session.run(cypher, drug_id=drug_id).single()
    return result["info"] if result else None

def get_disease_info(session: Session, disease_id: str):
    cypher = "MATCH (d:Disease {id: $disease_id}) RETURN properties(d) AS info"
    result = session.run(cypher, disease_id=disease_id).single()
    return result["info"] if result else None

def get_drug_target_relationships(session: Session, drug_id: str):
    cypher = """
    MATCH (d:Drug {id: $drug_id})-[r:TARGETS]->(t:TargetProtein)
    RETURN t.id AS target_id, t.name AS target_name, type(r) AS relationship
    """
    result = session.run(cypher, drug_id=drug_id)
    return [record.data() for record in result]

def get_disease_gene_relationships(session: Session, disease_id: str):
    cypher = """
    MATCH (g:Gene)-[r:ASSOCIATED_WITH]->(d:Disease {id: $disease_id})
    RETURN g.id AS gene_id, g.name AS gene_name, type(r) AS relationship
    """
    result = session.run(cypher, disease_id=disease_id)
    return [record.data() for record in result]

def get_explanation_paths(session: Session, drug_id: str, disease_id: str):
    cypher = """
    MATCH path = (dr:Drug {id: $drug_id})-[:TARGETS]->(t:TargetProtein)-[*1..2]-(g:Gene)-[:ASSOCIATED_WITH]->(di:Disease {id: $disease_id})
    RETURN [n in nodes(path) | properties(n)] AS nodes, [r in relationships(path) | type(r)] AS relationships
    LIMIT 5
    """
    result = session.run(cypher, drug_id=drug_id, disease_id=disease_id)
    return [record.data() for record in result]
